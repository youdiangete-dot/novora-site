import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export type PaidCreditEnvironment = 'production' | 'sandbox';

export type GrantedPaidOrder = {
  orderId: string;
  units: number;
};

export interface PaidCreditLedgerDriver {
  listGrantedOrders(memberId: string, environment: PaidCreditEnvironment): Promise<GrantedPaidOrder[]>;
  listActiveOrderIds(orderIds: string[]): Promise<Set<string>>;
  countActiveAttemptsByOrder?(orderIds: string[]): Promise<Map<string, number>>;
  tryInsertReservedAttempt(input: { attemptId: string; orderId: string }): Promise<'reserved' | 'conflict'>;
  tryReserveViaAtomicRpc?(memberId: string, environment: PaidCreditEnvironment, attemptId: string): Promise<string | null | 'missing_rpc'>;
  settleAttempt(input: { attemptId: string; state: 'used' | 'returned' }): Promise<boolean>;
}

export function isStudioPaidCreditConsumeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.VERCEL_ENV === 'production') {
    return (
      env.NOVORA_DESIGN_CREDIT_CONTROLLED_ENABLED === 'true' &&
      (env.NOVORA_FORMAL_PAID_CONSUME_ENABLED === 'true' ||
        env.NOVORA_STUDIO_PAID_CONSUME_ENABLED === 'true')
    );
  }
  if (env.VERCEL_ENV === 'preview') {
    return (
      env.NOVORA_ISOLATED_PAID_CONSUME_ENABLED === 'true' ||
      env.NOVORA_STUDIO_PAID_CONSUME_ENABLED === 'true'
    );
  }
  return env.NOVORA_STUDIO_PAID_CONSUME_ENABLED !== 'false';
}

export function resolveStudioPaidCreditEnvironment(
  env: Record<string, string | undefined> = process.env,
): PaidCreditEnvironment {
  return env.VERCEL_ENV === 'production' ? 'production' : 'sandbox';
}

export function createStudioPaidCreditManager(
  driver: PaidCreditLedgerDriver,
  makeId: () => string = () => randomUUID(),
) {
  return {
    async countAvailableCredits(
      memberId: string,
      environment: PaidCreditEnvironment,
    ): Promise<number> {
      const granted = await driver.listGrantedOrders(memberId, environment);
      if (granted.length === 0) return 0;
      const orderIds = granted.map((g) => g.orderId);
      if (driver.countActiveAttemptsByOrder) {
        const activeCounts = await driver.countActiveAttemptsByOrder(orderIds);
        let total = 0;
        for (const order of granted) {
          const used = activeCounts.get(order.orderId) ?? 0;
          total += Math.max(0, order.units - used);
        }
        return total;
      }
      const activeIds = await driver.listActiveOrderIds(orderIds);
      let total = 0;
      for (const order of granted) {
        if (!activeIds.has(order.orderId) && order.units > 0) {
          total += order.units;
        }
      }
      return total;
    },

    async reserveOneCredit(
      memberId: string,
      environment: PaidCreditEnvironment,
    ): Promise<{ orderId: string; attemptId: string } | null> {
      const attemptId = makeId();
      if (driver.tryReserveViaAtomicRpc) {
        const rpcOrderId = await driver.tryReserveViaAtomicRpc(memberId, environment, attemptId);
        if (rpcOrderId !== 'missing_rpc') {
          return rpcOrderId ? { orderId: rpcOrderId, attemptId } : null;
        }
      }

      const granted = await driver.listGrantedOrders(memberId, environment);
      if (granted.length === 0) return null;
      const orderIds = granted.map((g) => g.orderId);
      if (driver.countActiveAttemptsByOrder) {
        const activeCounts = await driver.countActiveAttemptsByOrder(orderIds);
        for (const order of granted) {
          const used = activeCounts.get(order.orderId) ?? 0;
          if (used >= order.units) continue;
          const result = await driver.tryInsertReservedAttempt({
            attemptId,
            orderId: order.orderId,
          });
          if (result === 'reserved') {
            return { orderId: order.orderId, attemptId };
          }
        }
        return null;
      }

      const activeIds = await driver.listActiveOrderIds(orderIds);
      for (const order of granted) {
        if (activeIds.has(order.orderId) || order.units <= 0) continue;
        const result = await driver.tryInsertReservedAttempt({
          attemptId,
          orderId: order.orderId,
        });
        if (result === 'reserved') {
          return { orderId: order.orderId, attemptId };
        }
      }
      return null;
    },

    async settleCredit(attemptId: string, ok: boolean): Promise<'used' | 'returned' | 'noop'> {
      const nextState: 'used' | 'returned' = ok ? 'used' : 'returned';
      const changed = await driver.settleAttempt({ attemptId, state: nextState });
      return changed ? nextState : 'noop';
    },
  };
}

export function createSupabasePaidCreditDriver(db: SupabaseClient): PaidCreditLedgerDriver {
  return {
    async listGrantedOrders(memberId, environment) {
      const { data: orders, error: ordersError } = await db
        .from('novora_credit_order')
        .select('id, created_at')
        .eq('member_id', memberId)
        .eq('environment', environment)
        .order('created_at', { ascending: true });
      if (ordersError || !orders?.length) return [];

      const orderIds = orders.map((o) => String(o.id));
      const { data: grants, error: grantsError } = await db
        .from('novora_credit_grant')
        .select('order_id, units')
        .in('order_id', orderIds);
      if (grantsError || !grants?.length) return [];

      const grantMap = new Map<string, number>();
      for (const g of grants) {
        const units = Number(g.units ?? 0);
        if (Number.isFinite(units) && units > 0) {
          grantMap.set(String(g.order_id), Math.floor(units));
        }
      }

      const result: GrantedPaidOrder[] = [];
      for (const id of orderIds) {
        const units = grantMap.get(id);
        if (units && units > 0) {
          result.push({ orderId: id, units });
        }
      }
      return result;
    },

    async listActiveOrderIds(orderIds) {
      if (orderIds.length === 0) return new Set();
      const { data, error } = await db
        .from('novora_credit_attempt')
        .select('order_id')
        .in('order_id', orderIds)
        .in('state', ['reserved', 'used']);
      if (error) {
        throw new Error('Unable to inspect active paid credit attempts.');
      }
      return new Set((data ?? []).map((row) => String(row.order_id)));
    },

    async countActiveAttemptsByOrder(orderIds) {
      const counts = new Map<string, number>();
      if (orderIds.length === 0) return counts;
      const { data, error } = await db
        .from('novora_credit_attempt')
        .select('order_id')
        .in('order_id', orderIds)
        .in('state', ['reserved', 'used']);
      if (error) {
        throw new Error('Unable to count active paid credit attempts.');
      }
      for (const row of data ?? []) {
        const id = String(row.order_id);
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      return counts;
    },

    async tryReserveViaAtomicRpc(memberId, environment, attemptId) {
      const { data, error } = await db.rpc('novora_studio_reserve_legacy_credit', {
        p_member: memberId,
        p_environment: environment,
        p_attempt_id: attemptId,
      });
      if (error) {
        const code = typeof error.code === 'string' ? error.code : '';
        const msg = typeof error.message === 'string' ? error.message : '';
        if (code === '42883' || code === 'PGRST202' || /could not find the function|does not exist/i.test(msg)) {
          return 'missing_rpc';
        }
        throw new Error('Unable to reserve legacy paid credit atomically.');
      }
      return typeof data === 'string' && data.length > 0 ? data : null;
    },

    async tryInsertReservedAttempt({ attemptId, orderId }) {
      const { error } = await db.from('novora_credit_attempt').insert({
        id: attemptId,
        order_id: orderId,
        brief_id: null,
        state: 'reserved',
      });
      if (error) {
        const code = typeof error.code === 'string' ? error.code : '';
        if (code === '23505') return 'conflict';
        throw new Error('Unable to reserve paid credit.');
      }
      return 'reserved';
    },

    async settleAttempt({ attemptId, state }) {
      const { data, error } = await db
        .from('novora_credit_attempt')
        .update({ state })
        .eq('id', attemptId)
        .eq('state', 'reserved')
        .select('id')
        .maybeSingle();
      if (error) {
        throw new Error('Unable to settle paid credit.');
      }
      return Boolean(data?.id);
    },
  };
}
