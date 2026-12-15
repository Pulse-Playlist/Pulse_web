import { NextRequest, NextResponse } from 'next/server';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

// Sliding window in-memory rate-limit store per IP
// shortcut: in-memory Map is per-instance; move to Redis/Upstash if multi-instance rate limits matter
const ipBuckets = new Map<string, RateLimitBucket>();
let lastSweepAt = 0;

// Limits per 15-second window:
// - API writes (POST/PATCH): max 12 requests per 15s
// - General page / API GET floods: max 60 requests per 15s
const WINDOW_MS = 15_000;
const MAX_API_MUTATION_REQUESTS = 12;
const MAX_GENERAL_REQUESTS = 60;
const MAX_BUCKETS = 5_000;
const STATIC_EXT_RE = /\.(?:png|jpe?g|webp|gif|svg|ico|css|js|woff2?|ttf|map|txt|xml)$/i;

function getClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get('x-vercel-forwarded-for');
  if (vercelIp) {
    return vercelIp.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req.headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim().slice(0, 64);
  }
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    // Use rightmost hop added by trusted proxy rather than client-spoofable leftmost value
    const parts = forwarded.split(',');
    return parts[parts.length - 1].trim().slice(0, 64);
  }
  return '127.0.0.1';
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith('/api/');
  const isReadMethod = req.method === 'GET' || req.method === 'HEAD';

  // Never skip rate-limiting for /api/* routes via static or prefetch bypasses
  if (
    pathname.startsWith('/rate-limit') ||
    pathname.startsWith('/_next') ||
    (!isApi &&
      isReadMethod &&
      (pathname.startsWith('/logos') ||
        pathname.startsWith('/covers') ||
        pathname.startsWith('/data') ||
        STATIC_EXT_RE.test(pathname) ||
        req.headers.get('next-router-prefetch') === '1' ||
        req.headers.get('purpose') === 'prefetch'))
  ) {
    return NextResponse.next();
  }

  const now = Date.now();
  const ip = getClientIp(req);
  const isApiMutation = isApi && req.method !== 'GET' && req.method !== 'HEAD';
  const bucketKey = `${ip}:${isApiMutation ? 'mut' : 'gen'}`;
  const limit = isApiMutation ? MAX_API_MUTATION_REQUESTS : MAX_GENERAL_REQUESTS;

  // Periodic sweep (at most once per window) + hard cap eviction to prevent memory/CPU DoS
  if (ipBuckets.size >= MAX_BUCKETS) {
    if (now - lastSweepAt >= WINDOW_MS) {
      lastSweepAt = now;
      for (const [k, v] of ipBuckets.entries()) {
        if (now > v.resetAt) ipBuckets.delete(k);
      }
    }
    if (ipBuckets.size >= MAX_BUCKETS) {
      const oldestKey = ipBuckets.keys().next().value;
      if (oldestKey !== undefined) ipBuckets.delete(oldestKey);
    }
  }

  let bucket = ipBuckets.get(bucketKey);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 1, resetAt: now + WINDOW_MS };
    ipBuckets.set(bucketKey, bucket);
  } else {
    bucket.count += 1;
  }

  if (bucket.count > limit) {
    const retryAfterSec = Math.max(5, Math.ceil((bucket.resetAt - now) / 1000));

    // For API calls, return a 429 JSON response with Retry-After header
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        {
          error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
          retryAfter: retryAfterSec,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfterSec),
          },
        }
      );
    }

    // For page navigation floods, redirect to the dedicated /rate-limit cooldown page
    const redirectUrl = req.nextUrl.clone();
    redirectUrl.pathname = '/rate-limit';
    redirectUrl.searchParams.set('retry', String(retryAfterSec));
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
