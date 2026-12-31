import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getBackendInternalUrl } from '@/lib/backend-url';

export const dynamic = 'force-dynamic';

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'authorization',
  'content-type',
  'cookie',
  'idempotency-key',
  'if-match',
  'if-none-match',
  'origin',
  'referer',
  'user-agent',
  'x-correlation-id',
  'x-requested-with',
  'x-tenant-id',
  'x-workspace-id',
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  'cache-control',
  'content-disposition',
  'content-type',
  'etag',
  'location',
  'pragma',
  'ratelimit-limit',
  'ratelimit-remaining',
  'ratelimit-reset',
  'retry-after',
  'x-correlation-id',
] as const;

async function proxyToBackend(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  if (
    path.length === 0 ||
    path.some(
      (segment) =>
        segment === '.' ||
        segment === '..' ||
        segment.includes('/') ||
        segment.includes('\\') ||
        segment.includes('\0')
    )
  ) {
    return NextResponse.json(
      {
        type: 'about:blank',
        title: 'Bad Request',
        status: 400,
        code: 'ERR-025',
        detail: 'Malformed API request path.',
      },
      { status: 400 }
    );
  }

  const backendBase = getBackendInternalUrl();
  const targetUrl = `${backendBase}/api/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;
  if (!targetUrl.startsWith(`${backendBase}/api/v1/`)) {
    return NextResponse.json(
      {
        type: 'about:blank',
        title: 'Bad Request',
        status: 400,
        code: 'ERR-025',
        detail: 'Invalid proxy target.',
      },
      { status: 400 }
    );
  }

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  const forwardedHost = request.headers.get('host');
  if (forwardedHost) {
    headers.set('x-forwarded-host', forwardedHost);
  }

  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip');
  if (clientIp) {
    headers.set('x-forwarded-for', clientIp);
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  let backendResponse: Response;
  try {
    backendResponse = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      {
        type: 'about:blank',
        title: 'Bad Gateway',
        status: 502,
        code: 'ERR-114',
        detail: 'Backend API service is unreachable.',
      },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = backendResponse.headers.get(name);
    if (value) {
      responseHeaders.set(name, value);
    }
  }

  const setCookies =
    typeof backendResponse.headers.getSetCookie === 'function'
      ? backendResponse.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append('Set-Cookie', cookie);
  }

  if (backendResponse.status === 204 || backendResponse.status === 304) {
    return new NextResponse(null, {
      status: backendResponse.status,
      headers: responseHeaders,
    });
  }

  return new NextResponse(backendResponse.body, {
    status: backendResponse.status,
    headers: responseHeaders,
  });
}

export {
  proxyToBackend as GET,
  proxyToBackend as POST,
  proxyToBackend as PUT,
  proxyToBackend as PATCH,
  proxyToBackend as DELETE,
  proxyToBackend as OPTIONS,
};
