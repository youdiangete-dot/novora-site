import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { reconcileAllStaleStudioJobs } from '../../../../lib/studio/sketch-jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  if (cronSecret && safeEqual(authHeader, `Bearer ${cronSecret}`)) {
    return true;
  }

  const adminKey = process.env.NOVORA_ADMIN_ACCESS_KEY?.trim();
  const suppliedAdmin = request.headers.get('x-novora-admin-key')?.trim() ?? '';
  if (adminKey && suppliedAdmin && safeEqual(suppliedAdmin, adminKey)) {
    return true;
  }

  // Vercel automatically sets x-vercel-cron: 1 on scheduled cron invocations and strips spoofed headers.
  if (request.headers.get('x-vercel-cron') === '1' && !cronSecret) {
    return true;
  }

  return false;
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  const result = await reconcileAllStaleStudioJobs(50);
  return NextResponse.json(
    { ok: true, ...result },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
