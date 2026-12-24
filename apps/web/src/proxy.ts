import { NextResponse, type NextRequest } from 'next/server';

/** A fresh script nonce for every page. Runs before rendering. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const assets = process.env['NEXT_PUBLIC_ASSET_BASE']?.startsWith('http') ? ` ${new URL(process.env['NEXT_PUBLIC_ASSET_BASE']).origin}` : '';
  const edge = process.env['EDGE_URL'] ? ` ${new URL(process.env['EDGE_URL']).origin}` : '';
  const csp = [
    "default-src 'self'",
    // the mesh decoder is WebAssembly
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    `connect-src 'self' blob: data:${assets}${edge}`,
    "worker-src 'self' blob:",
    "font-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}
export const config = { matcher: [{ source: '/((?!api|_next/static|_next/image|packages|packages-private|stills|favicon.ico).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }] }] };
