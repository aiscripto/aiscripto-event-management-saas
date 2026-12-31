/**
 * Canonical RFC 9457 / RFC 7807 error definitions aligned with docs/architecture/14_API_ERROR_STANDARDS.md.
 * Only shared infrastructure errors are defined here; domain errors are added in their respective phases.
 */
export interface ErrorDefinition {
  readonly errId: string;
  readonly code: string;
  readonly status: number;
  readonly title: string;
  readonly retryable: boolean;
}

export const ERROR_CATALOG = {
  INTERNAL_SERVER_ERROR: {
    errId: 'ERR-000',
    code: 'INTERNAL_SERVER_ERROR',
    status: 500,
    title: 'Internal Server Error',
    retryable: false,
  },
  BAD_REQUEST: {
    errId: 'ERR-000',
    code: 'BAD_REQUEST',
    status: 400,
    title: 'Bad Request',
    retryable: false,
  },
  VALIDATION_FAILED: {
    errId: 'ERR-025',
    code: 'SUBMISSION_VALIDATION_FAILED',
    status: 422,
    title: 'Validation Failed',
    retryable: false,
  },
  UNAUTHORIZED: {
    errId: 'ERR-001',
    code: 'AUTH_INVALID_CREDENTIALS',
    status: 401,
    title: 'Unauthorized',
    retryable: false,
  },
  ACCOUNT_LOCKED: {
    errId: 'ERR-002',
    code: 'AUTH_ACCOUNT_LOCKED',
    status: 423,
    title: 'Account Temporarily Locked',
    retryable: false,
  },
  MFA_REQUIRED: {
    errId: 'ERR-003',
    code: 'AUTH_MFA_REQUIRED',
    status: 403,
    title: 'Multi-Factor Authentication Required',
    retryable: false,
  },
  TOKEN_REUSE_DETECTED: {
    errId: 'ERR-004',
    code: 'AUTH_TOKEN_REUSE_DETECTED',
    status: 401,
    title: 'Session Invalidated',
    retryable: false,
  },
  SSO_REQUIRED: {
    errId: 'ERR-005',
    code: 'AUTH_SSO_REQUIRED',
    status: 403,
    title: 'Single Sign-On Required',
    retryable: false,
  },
  FORBIDDEN: {
    errId: 'ERR-006',
    code: 'RBAC_FORBIDDEN',
    status: 403,
    title: 'Forbidden',
    retryable: false,
  },
  TENANT_SUSPENDED: {
    errId: 'ERR-008',
    code: 'TENANT_SUSPENDED',
    status: 403,
    title: 'Account or Tenant Suspended',
    retryable: false,
  },
  EMAIL_NOT_VERIFIED: {
    errId: 'ERR-009',
    code: 'AUTH_EMAIL_NOT_VERIFIED',
    status: 403,
    title: 'Email Verification Required',
    retryable: false,
  },
  VERIFICATION_TOKEN_INVALID: {
    errId: 'ERR-012',
    code: 'AUTH_VERIFICATION_TOKEN_INVALID',
    status: 400,
    title: 'Invalid Verification Token',
    retryable: false,
  },
  VERIFICATION_TOKEN_EXPIRED: {
    errId: 'ERR-013',
    code: 'AUTH_VERIFICATION_TOKEN_EXPIRED',
    status: 410,
    title: 'Verification Token Expired',
    retryable: false,
  },
  VERIFICATION_TOKEN_USED: {
    errId: 'ERR-014',
    code: 'AUTH_VERIFICATION_TOKEN_USED',
    status: 409,
    title: 'Verification Token Already Used',
    retryable: false,
  },
  CAPTCHA_FAILED: {
    errId: 'ERR-015',
    code: 'AUTH_CAPTCHA_VERIFICATION_FAILED',
    status: 403,
    title: 'Bot Verification Failed',
    retryable: true,
  },
  PASSWORD_RESET_TOKEN_INVALID: {
    errId: 'ERR-016',
    code: 'AUTH_RESET_TOKEN_INVALID',
    status: 400,
    title: 'Invalid Password Reset Token',
    retryable: false,
  },
  PASSWORD_RESET_TOKEN_EXPIRED: {
    errId: 'ERR-017',
    code: 'AUTH_RESET_TOKEN_EXPIRED',
    status: 410,
    title: 'Password Reset Token Expired',
    retryable: false,
  },
  PASSWORD_RESET_TOKEN_USED: {
    errId: 'ERR-018',
    code: 'AUTH_RESET_TOKEN_USED',
    status: 409,
    title: 'Password Reset Token Already Used',
    retryable: false,
  },
  MFA_CHALLENGE_EXPIRED: {
    errId: 'ERR-019',
    code: 'AUTH_MFA_CHALLENGE_EXPIRED',
    status: 401,
    title: 'MFA Challenge Expired or Invalid',
    retryable: false,
  },
  MFA_CODE_INVALID: {
    errId: 'ERR-020',
    code: 'AUTH_MFA_CODE_INVALID',
    status: 401,
    title: 'Invalid Verification Code',
    retryable: false,
  },
  NOT_FOUND: {
    errId: 'ERR-000',
    code: 'NOT_FOUND',
    status: 404,
    title: 'Resource Not Found',
    retryable: false,
  },
  CONFLICT: {
    errId: 'ERR-000',
    code: 'CONFLICT',
    status: 409,
    title: 'Resource Conflict',
    retryable: false,
  },
  UNSUPPORTED_MEDIA_OR_SIZE: {
    errId: 'ERR-028',
    code: 'FILE_TYPE_OR_SIZE_REJECTED',
    status: 415,
    title: 'Unsupported File Type or Size',
    retryable: false,
  },
  PAYLOAD_TOO_LARGE: {
    errId: 'ERR-028',
    code: 'PAYLOAD_TOO_LARGE',
    status: 413,
    title: 'Payload Too Large',
    retryable: false,
  },
  RATE_LIMITED: {
    errId: 'ERR-094',
    code: 'API_RATE_LIMIT_EXCEEDED',
    status: 429,
    title: 'Too Many Requests',
    retryable: true,
  },
  RLS_CONTEXT_NOT_BOUND: {
    errId: 'ERR-011',
    code: 'RLS_CONTEXT_NOT_BOUND',
    status: 500,
    title: 'Internal Security Context Error',
    retryable: false,
  },
  DATABASE_ERROR: {
    errId: 'ERR-000',
    code: 'DATABASE_ERROR',
    status: 500,
    title: 'Database Error',
    retryable: false,
  },
  DATABASE_TIMEOUT: {
    errId: 'ERR-063',
    code: 'ANALYTICS_QUERY_TIMEOUT',
    status: 504,
    title: 'Database Query Timed Out',
    retryable: true,
  },
  SERVICE_UNAVAILABLE: {
    errId: 'ERR-114',
    code: 'SERVICE_OVERLOADED_RETRY_AFTER',
    status: 503,
    title: 'Service Unavailable',
    retryable: true,
  },
} as const satisfies Record<string, ErrorDefinition>;

export type ErrorCatalogKey = keyof typeof ERROR_CATALOG;
