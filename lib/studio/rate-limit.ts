import 'server-only';

import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { checkPublicApiRateLimit } from '../server/public-api-rate-limit';
import { checkMemoryFixedWindow } from './memory-window';

function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for') ?? request.headers.get('x-vercel-forwarded-for');
  const first = xff?.split(',')[0]?.trim();
  return first || request.headers.get('x-real-ip')?.trim() || request.headers.get('cf-connecting-ip')?.trim() || 'unknown';
}

function hashKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

export function enforceStudioOrigin(request: Request & { nextUrl?: URL }): NextResponse | null {
  const origin = request.headers.get('origin');
  if (!origin) return null;

  let parsedOrigin: string;
  try {
    parsedOrigin = new URL(origin).origin;
  } catch {
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  }

  const allowed = new Set<string>();
  if (request.nextUrl?.origin) allowed.add(request.nextUrl.origin);

  const rawHost = (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))?.split(',')[0]?.trim();
  const rawProto = (request.headers.get('x-forwarded-proto') ?? '').split(',')[0]?.trim()
    || request.nextUrl?.protocol.replace(/:$/, '')
    || 'https';
  if (rawHost && (rawProto === 'http' || rawProto === 'https')) {
    try {
      allowed.add(new URL(`${rawProto}://${rawHost}`).origin);
    } catch {
      // Ignore malformed host header.
    }
  }

  if (!allowed.has(parsedOrigin)) {
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  }
  return null;
}

export function enforceJsonContentType(request: Request): NextResponse | null {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return NextResponse.json(
      { error: 'Content-Type must be application/json.' },
      { status: 415, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  return null;
}

export async function enforceStudioRateLimit(
  request: Request,
  opts: {
    routeName: string;
    keyPrefix: string;
    limit: number;
    windowSeconds: number;
    keyOverride?: string | null;
  },
): Promise<NextResponse | null> {
  // 1. Reuse existing Upstash / Vercel KV limiter when configured.
  const upstream = await checkPublicApiRateLimit({
    routeName: opts.routeName,
    request,
    policy: {
      keyPrefix: opts.keyPrefix,
      limit: opts.limit,
      windowSeconds: opts.windowSeconds,
    },
  });

  if (upstream.mode === 'enforced') {
    if (!upstream.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.', code: 'RATE_LIMITED' },
        {
          status: 429,
          headers: {
            'Cache-Control': 'private, no-store',
            ...(upstream.headers ?? {}),
          },
        },
      );
    }
    return null;
  }

  // 2. Active bounded in-process fallback when Redis env vars are absent.
  const identifier = opts.keyOverride?.trim() || getClientIp(request);
  const local = checkMemoryFixedWindow({
    key: `${opts.keyPrefix}:${hashKey(identifier)}`,
    limit: opts.limit,
    windowSeconds: opts.windowSeconds,
  });

  if (!local.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment and try again.', code: 'RATE_LIMITED' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'private, no-store',
          'Retry-After': String(local.retryAfterSeconds),
          'X-RateLimit-Limit': String(local.limit),
          'X-RateLimit-Remaining': String(local.remaining),
          'X-RateLimit-Reset': String(local.resetAtSeconds),
        },
      },
    );
  }

  return null;
}
