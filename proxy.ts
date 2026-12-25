import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

// Routes that require authentication
const PROTECTED_PREFIXES = [
  '/today',
  '/week',
  '/goals',
  '/review',
  '/dashboard',
  '/habits',
  '/notes',
  '/settings',
];

function matchesRoute(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

/**
 * Only scripts carrying this response's nonce may run, so injected markup cannot
 * execute. Styles stay inline because charts and menus set `style` attributes.
 */
function contentSecurityPolicy(nonce: string, https: boolean) {
  const development = process.env.NODE_ENV === 'development';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // This is only a fast redirect for missing cookies. Pages, actions and API
  // handlers still validate the session against the database before reading data.
  // Doing that here as well adds a serial DB round trip to every prefetch/save.
  const isProtected = PROTECTED_PREFIXES.some((prefix) => matchesRoute(pathname, prefix));
  if (isProtected && !getSessionCookie(request)) {
    const signInUrl = new URL('/login', request.url);
    signInUrl.searchParams.set('next', pathname + search);
    return NextResponse.redirect(signInUrl);
  }

  // The offline apps use this same build on http://127.0.0.1, where both
  // HTTPS-only rules would break every request.
  const https = process.env.BETTER_AUTH_URL?.startsWith('https://') ?? false;
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, https);

  const headers = new Headers(request.headers);
  headers.set('x-lifeos-return-to', pathname + search);
  headers.set('x-nonce', nonce);
  // Next.js reads the nonce from the request to stamp its own scripts.
  headers.set('content-security-policy', policy);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  if (https) {
    response.headers.set('strict-transport-security', 'max-age=63072000; includeSubDomains');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2|webmanifest|txt|xml)$).*)',
  ],
};
