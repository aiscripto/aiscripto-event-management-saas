import type { Logger } from 'pino';

export interface TurnstileVerificationResult {
  readonly verified: boolean;
  readonly errorCodes: readonly string[];
}

export interface TurnstileVerifier {
  readonly enabled: boolean;
  verify(token: string | undefined, remoteIp?: string): Promise<TurnstileVerificationResult>;
}

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Server-side Cloudflare Turnstile verifier protecting public registration and resend endpoints
 * against automated bots when TURNSTILE_SECRET_KEY is configured.
 * Fails closed whenever enabled and verification fails or errors out.
 */
export function createTurnstileVerifier(options: {
  readonly secretKey?: string;
  readonly logger?: Logger;
  readonly timeoutMs?: number;
}): TurnstileVerifier {
  const secretKey = options.secretKey?.trim();
  const enabled = Boolean(secretKey);
  const timeoutMs = options.timeoutMs ?? 5_000;

  return {
    enabled,

    async verify(token: string | undefined, remoteIp?: string): Promise<TurnstileVerificationResult> {
      if (!enabled || !secretKey) {
        return { verified: true, errorCodes: [] };
      }

      if (!token || token.trim().length < 10) {
        return { verified: false, errorCodes: ['missing-input-response'] };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const body = new URLSearchParams({
          secret: secretKey,
          response: token.trim(),
        });
        if (remoteIp) {
          body.set('remoteip', remoteIp);
        }

        const response = await fetch(TURNSTILE_VERIFY_URL, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        });

        if (!response.ok) {
          options.logger?.warn(
            { event: 'auth.turnstile.http_error', status: response.status },
            'Turnstile verification endpoint returned non-2xx status'
          );
          return { verified: false, errorCodes: [`http-${response.status}`] };
        }

        const payload = (await response.json()) as {
          success?: boolean;
          'error-codes'?: string[];
        };

        return {
          verified: payload.success === true,
          errorCodes: Array.isArray(payload['error-codes']) ? payload['error-codes'] : [],
        };
      } catch (err) {
        options.logger?.warn(
          {
            event: 'auth.turnstile.network_error',
            error: err instanceof Error ? err.message : 'unknown',
          },
          'Turnstile verification request failed (failing closed)'
        );
        return { verified: false, errorCodes: ['network-error'] };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
