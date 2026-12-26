import { NextResponse, type NextRequest } from 'next/server';

const EXPLOIT_PATH_RE =
  /^\/(?:\.env|\.git|\.DS_Store|wp-admin|wp-login\.php|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|cgi-bin|vendor\/phpunit|actuator|server-status)(?:\/|$)/i;

const SCANNER_UA_RE = /\b(?:sqlmap|nikto|nmap|masscan|zgrab|gobuster|dirbuster|nuclei|wpscan)\b/i;

interface Bucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, Bucket>();

function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    rateBuckets.set(key, { count: 1, resetAt });
    // Prevent unbounded memory growth across warm isolates
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Block common CMS / env / git / scanner exploit probes immediately
  if (EXPLOIT_PATH_RE.test(pathname)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  // 2. Block known automated vulnerability scanner User-Agents on API routes
  const ua = request.headers.get('user-agent') ?? '';
  if (pathname.startsWith('/api/') && (!ua.trim() || SCANNER_UA_RE.test(ua))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // 3. Per-IP rate limiting on write/admin and feed API endpoints
  if (pathname.startsWith('/api/')) {
    const ip = getClientIp(request);
    const isAdminOrWrite =
      pathname.startsWith('/api/feedback') ||
      pathname.startsWith('/api/push/') ||
      pathname.startsWith('/api/ads/');

    // Admin login / write endpoints: 30 req / min; /api/feed: 120 req / min
    const limit = isAdminOrWrite ? 30 : 120;
    const bucketKey = `${isAdminOrWrite ? 'write' : 'read'}:${ip}`;
    const { allowed, remaining, resetAt } = checkRateLimit(bucketKey, limit, 60_000);

    if (!allowed) {
      const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
      return NextResponse.json(
        { error: 'Too many requests. Please slow down.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfter),
            'X-RateLimit-Limit': String(limit),
            'X-RateLimit-Remaining': '0',
          },
        },
      );
    }

    const res = NextResponse.next();
    res.headers.set('X-RateLimit-Limit', String(limit));
    res.headers.set('X-RateLimit-Remaining', String(remaining));
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|logo-icon.png|logo-full.png|manifest.json|sw.js).*)',
  ],
};
