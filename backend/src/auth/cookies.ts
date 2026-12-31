import type { Request, Response } from 'express';
import { AUTH_SESSION_POLICY } from './constants.ts';

/**
 * Parses an HTTP Cookie header safely without external dependencies.
 */
export function parseCookies(headerValue: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;

  for (const part of headerValue.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function getRefreshTokenFromRequest(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const value = cookies[AUTH_SESSION_POLICY.refreshCookieName];
  return value && value.length >= 16 ? value : null;
}

function appendSetCookieHeader(res: Response, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

/**
 * Emits the HttpOnly refresh token cookie using `HttpOnly; Secure; SameSite=None; Partitioned`
 * directly via Set-Cookie so both top-level and cross-site embedded iframe previews work cleanly
 * while keeping refresh tokens invisible to JavaScript.
 */
export function setRefreshTokenCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number
): void {
  const cookie = [
    `${AUTH_SESSION_POLICY.refreshCookieName}=${encodeURIComponent(token)}`,
    `Path=${AUTH_SESSION_POLICY.refreshCookiePath}`,
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');

  appendSetCookieHeader(res, cookie);
}

/**
 * Clears the refresh token cookie with identical attributes so browsers delete it reliably.
 */
export function clearRefreshTokenCookie(res: Response): void {
  const cookie = [
    `${AUTH_SESSION_POLICY.refreshCookieName}=`,
    `Path=${AUTH_SESSION_POLICY.refreshCookiePath}`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');

  appendSetCookieHeader(res, cookie);
}

/**
 * Verifies CSRF protection on cookie-authenticated state-changing requests:
 * accepts either a matching Origin/Referer host against X-Forwarded-Host / Host /
 * allowed origins, OR an explicit custom header (`X-Requested-With`).
 */
export function isCsrfRequestValid(
  req: Pick<Request, 'headers'>,
  allowedOrigins: readonly string[] = []
): boolean {
  const customHeader = req.headers['x-requested-with'];
  if (typeof customHeader === 'string' && customHeader.trim().length > 0) {
    return true;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  const candidate = typeof originHeader === 'string' ? originHeader : refererHeader;
  if (!candidate) {
    return false;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(candidate);
  } catch {
    return false;
  }

  if (allowedOrigins.includes(parsedOrigin.origin)) {
    return true;
  }

  const forwardedHost = req.headers['x-forwarded-host'];
  const expectedHostRaw =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ?? req.headers.host;
  if (!expectedHostRaw) {
    return false;
  }

  const expectedHost = expectedHostRaw.split(',')[0]?.trim().toLowerCase();
  return Boolean(expectedHost && parsedOrigin.host.toLowerCase() === expectedHost);
}
