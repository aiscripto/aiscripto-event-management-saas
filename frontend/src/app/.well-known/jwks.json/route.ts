import { NextResponse } from 'next/server';
import { getBackendInternalUrl } from '@/lib/backend-url';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const response = await fetch(`${getBackendInternalUrl()}/.well-known/jwks.json`, {
      cache: 'no-store',
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json',
        'Cache-Control': response.headers.get('cache-control') || 'public, max-age=300',
      },
    });
  } catch {
    return NextResponse.json({ keys: [] }, { status: 502 });
  }
}
