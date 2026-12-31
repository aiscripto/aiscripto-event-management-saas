import { NextResponse } from 'next/server';
import { getBackendInternalUrl } from '@/lib/backend-url';

export const dynamic = 'force-dynamic';

export async function GET() {
  const backendBase = getBackendInternalUrl();
  let backendStatus: 'reachable' | 'unreachable' = 'unreachable';

  try {
    const res = await fetch(`${backendBase}/health/live`, { cache: 'no-store' });
    if (res.ok) {
      backendStatus = 'reachable';
    }
  } catch {
    backendStatus = 'unreachable';
  }

  return NextResponse.json(
    {
      status: 'ok',
      service: 'eventflow-frontend',
      backend: backendStatus,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
