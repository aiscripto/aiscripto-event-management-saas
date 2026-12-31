import { ZodError } from 'zod';
import { ERROR_CATALOG, type ErrorDefinition } from './error-catalog.ts';

export interface FieldError {
  field: string;
  rule: string;
  message: string;
  params?: Record<string, unknown>;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  errId: string;
  code: string;
  detail: string;
  instance: string;
  correlationId: string;
  timestamp: string;
  retryable: boolean;
  retryAfterSeconds?: number;
  fieldErrors?: FieldError[];
  meta?: Record<string, unknown>;
}

export interface AppErrorOptions {
  detail?: string;
  fieldErrors?: FieldError[];
  retryAfterSeconds?: number;
  meta?: Record<string, unknown>;
  cause?: unknown;
  expose?: boolean;
}

export class AppError extends Error {
  public readonly errId: string;
  public readonly code: string;
  public readonly status: number;
  public readonly title: string;
  public readonly retryable: boolean;
  public readonly detail: string;
  public readonly fieldErrors?: FieldError[];
  public readonly retryAfterSeconds?: number;
  public readonly meta?: Record<string, unknown>;
  public readonly expose: boolean;

  constructor(definition: ErrorDefinition, options: AppErrorOptions = {}) {
    super(options.detail ?? definition.title, options.cause ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.errId = definition.errId;
    this.code = definition.code;
    this.status = definition.status;
    this.title = definition.title;
    this.retryable = definition.retryable;
    this.detail = options.detail ?? definition.title;
    this.fieldErrors = options.fieldErrors;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.meta = options.meta;
    this.expose = options.expose ?? definition.status < 500;
  }
}

export class BadRequestError extends AppError {
  constructor(detail = 'The request could not be processed.', options: AppErrorOptions = {}) {
    super(ERROR_CATALOG.BAD_REQUEST, { ...options, detail, expose: true });
  }
}

export class ValidationError extends AppError {
  constructor(
    fieldErrors: FieldError[],
    detail = 'One or more fields failed validation.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.VALIDATION_FAILED, { ...options, detail, fieldErrors, expose: true });
  }

  static fromZodError(
    error: ZodError,
    detail = 'One or more fields failed validation.'
  ): ValidationError {
    const fieldErrors: FieldError[] = error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'body',
      rule: issue.code.toUpperCase(),
      message: issue.message,
    }));
    return new ValidationError(fieldErrors, detail, { cause: error });
  }
}

export class UnauthorizedError extends AppError {
  constructor(detail = 'Authentication is required.', options: AppErrorOptions = {}) {
    super(ERROR_CATALOG.UNAUTHORIZED, { ...options, detail, expose: true });
  }
}

export class AccountLockedError extends AppError {
  constructor(
    detail = 'Account is temporarily locked due to repeated failed sign-in attempts.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.ACCOUNT_LOCKED, { ...options, detail, expose: true });
  }
}

export class MfaRequiredError extends AppError {
  constructor(
    detail = 'Multi-factor authentication verification is required to complete sign-in.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.MFA_REQUIRED, { ...options, detail, expose: true });
  }
}

export class TokenReuseDetectedError extends AppError {
  constructor(
    detail = 'Your session was invalidated for security reasons. Please sign in again.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.TOKEN_REUSE_DETECTED, { ...options, detail, expose: true });
  }
}

export class ForbiddenError extends AppError {
  constructor(
    detail = 'You do not have permission to perform this action.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.FORBIDDEN, { ...options, detail, expose: true });
  }
}

export class AccountSuspendedError extends AppError {
  constructor(
    detail = 'This account is currently suspended or deactivated.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.TENANT_SUSPENDED, { ...options, detail, expose: true });
  }
}

export class EmailNotVerifiedError extends AppError {
  constructor(
    detail = 'Please verify your email address before signing in.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.EMAIL_NOT_VERIFIED, {
      ...options,
      detail,
      meta: { emailVerificationRequired: true, ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class VerificationTokenInvalidError extends AppError {
  constructor(
    detail = 'This verification link is invalid. Please request a new verification email.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.VERIFICATION_TOKEN_INVALID, {
      ...options,
      detail,
      meta: { reason: 'invalid', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class VerificationTokenExpiredError extends AppError {
  constructor(
    detail = 'This verification link has expired. Please request a new verification email.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.VERIFICATION_TOKEN_EXPIRED, {
      ...options,
      detail,
      meta: { reason: 'expired', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class VerificationTokenUsedError extends AppError {
  constructor(
    detail = 'This verification link has already been used.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.VERIFICATION_TOKEN_USED, {
      ...options,
      detail,
      meta: { reason: 'already_used', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class CaptchaVerificationError extends AppError {
  constructor(
    detail = 'Bot protection verification failed. Please refresh and try again.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.CAPTCHA_FAILED, { ...options, detail, expose: true });
  }
}

export class PasswordResetTokenInvalidError extends AppError {
  constructor(
    detail = 'This password reset link is invalid. Please request a new reset link.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.PASSWORD_RESET_TOKEN_INVALID, {
      ...options,
      detail,
      meta: { reason: 'invalid', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class PasswordResetTokenExpiredError extends AppError {
  constructor(
    detail = 'This password reset link has expired. Please request a new reset link.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.PASSWORD_RESET_TOKEN_EXPIRED, {
      ...options,
      detail,
      meta: { reason: 'expired', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class PasswordResetTokenUsedError extends AppError {
  constructor(
    detail = 'This password reset link has already been used. Please request a new one if needed.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.PASSWORD_RESET_TOKEN_USED, {
      ...options,
      detail,
      meta: { reason: 'already_used', ...(options.meta ?? {}) },
      expose: true,
    });
  }
}

export class MfaChallengeExpiredError extends AppError {
  constructor(
    detail = 'Your multi-factor authentication challenge has expired or is no longer valid. Please sign in again.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.MFA_CHALLENGE_EXPIRED, { ...options, detail, expose: true });
  }
}

export class MfaCodeInvalidError extends AppError {
  constructor(
    detail = 'The verification code you entered is invalid or has already been used.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.MFA_CODE_INVALID, { ...options, detail, expose: true });
  }
}

export class NotFoundError extends AppError {
  constructor(detail = 'The requested resource was not found.', options: AppErrorOptions = {}) {
    super(ERROR_CATALOG.NOT_FOUND, { ...options, detail, expose: true });
  }
}

export class ConflictError extends AppError {
  constructor(
    detail = 'The request conflicts with the current resource state.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.CONFLICT, { ...options, detail, expose: true });
  }
}

export class UnsupportedFileError extends AppError {
  constructor(
    detail = 'The uploaded file type or size is not permitted.',
    options: AppErrorOptions = {}
  ) {
    super(ERROR_CATALOG.UNSUPPORTED_MEDIA_OR_SIZE, { ...options, detail, expose: true });
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfterSeconds = 60, detail = 'Rate limit exceeded. Please retry later.') {
    super(ERROR_CATALOG.RATE_LIMITED, { retryAfterSeconds, detail, expose: true });
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    detail = 'Service temporarily unavailable.',
    retryAfterSeconds = 30,
    cause?: unknown
  ) {
    super(ERROR_CATALOG.SERVICE_UNAVAILABLE, { detail, retryAfterSeconds, cause, expose: true });
  }
}

export class DatabaseError extends AppError {
  public readonly pgCode?: string;

  constructor(
    definition: ErrorDefinition = ERROR_CATALOG.DATABASE_ERROR,
    detail = 'A database error occurred.',
    options: AppErrorOptions & { pgCode?: string } = {}
  ) {
    super(definition, { ...options, detail });
    this.pgCode = options.pgCode;
  }
}

interface PgLikeError {
  code?: unknown;
  name?: unknown;
  message?: unknown;
}

/**
 * Maps PostgreSQL driver error codes to safe AppErrors without exposing SQL, table names, or constraints.
 */
export function mapDatabaseError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const pgErr = (typeof error === 'object' && error !== null ? error : {}) as PgLikeError;
  const code = typeof pgErr.code === 'string' ? pgErr.code : undefined;

  switch (code) {
    case '23505':
      return new ConflictError('A record with the same unique value already exists.', {
        cause: error,
      });
    case '23503':
      return new ConflictError('The operation references a missing or dependent record.', {
        cause: error,
      });
    case '23514':
    case '23502':
      return new BadRequestError('The submitted data violates a required constraint.', {
        cause: error,
      });
    case '22P02':
      return new BadRequestError('Invalid input format supplied.', { cause: error });
    case '57014':
      return new DatabaseError(
        ERROR_CATALOG.DATABASE_TIMEOUT,
        'The database operation timed out. Please retry.',
        { cause: error, pgCode: code, expose: true }
      );
    case '42501':
      return new ForbiddenError('Access denied by database security policy.', { cause: error });
    case 'ECONNREFUSED':
    case 'ECONNRESET':
    case 'ETIMEDOUT':
    case '53300':
    case '08000':
    case '08003':
    case '08006':
      return new ServiceUnavailableError('Database service is temporarily unavailable.', 15, error);
    default:
      return new DatabaseError(
        ERROR_CATALOG.DATABASE_ERROR,
        'An unexpected internal error occurred.',
        { cause: error, pgCode: code, expose: false }
      );
  }
}

/**
 * Normalizes any thrown error into an AppError safely.
 */
export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof ZodError) {
    return ValidationError.fromZodError(error);
  }
  const maybePg = error as { code?: unknown } | null;
  if (maybePg && typeof maybePg === 'object' && typeof maybePg.code === 'string') {
    if (/^[0-9A-Z]{5}$/.test(maybePg.code) || maybePg.code.startsWith('ECONN')) {
      return mapDatabaseError(error);
    }
  }
  // Express JSON body parse SyntaxError or PayloadTooLargeError
  const httpLike = error as { status?: unknown; type?: unknown } | null;
  if (
    httpLike &&
    typeof httpLike === 'object' &&
    (httpLike.status === 413 || httpLike.type === 'entity.too.large')
  ) {
    return new AppError(ERROR_CATALOG.PAYLOAD_TOO_LARGE, {
      detail: 'Request payload exceeds the maximum permitted size.',
      cause: error,
      expose: true,
    });
  }
  if (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as { status?: unknown }).status === 400
  ) {
    return new BadRequestError('Malformed JSON request body.', { cause: error });
  }
  return new AppError(ERROR_CATALOG.INTERNAL_SERVER_ERROR, {
    detail: 'An unexpected internal error occurred.',
    cause: error,
    expose: false,
  });
}

export function buildProblemDetails(
  appError: AppError,
  options: {
    instance: string;
    correlationId: string;
    isProduction?: boolean;
    errorDocsBaseUrl?: string;
  }
): ProblemDetails {
  const baseUrl = options.errorDocsBaseUrl ?? 'https://errors.local.invalid';
  const safeDetail =
    appError.status >= 500 && !appError.expose
      ? 'An unexpected internal error occurred. Reference correlationId when contacting support.'
      : appError.detail;

  const problem: ProblemDetails = {
    type: `${baseUrl}/${appError.errId}`,
    title: appError.title,
    status: appError.status,
    errId: appError.errId,
    code: appError.code,
    detail: safeDetail,
    instance: options.instance,
    correlationId: options.correlationId,
    timestamp: new Date().toISOString(),
    retryable: appError.retryable,
  };

  if (appError.retryAfterSeconds !== undefined) {
    problem.retryAfterSeconds = appError.retryAfterSeconds;
  }
  if (appError.fieldErrors && appError.fieldErrors.length > 0) {
    problem.fieldErrors = appError.fieldErrors;
  }
  if (appError.meta && appError.expose) {
    problem.meta = appError.meta;
  }

  return problem;
}
