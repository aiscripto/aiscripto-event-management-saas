# PROMPT 024 — Prisma Schema Specification (`Prisma 7.x` Pinned)

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-024-PRISMA-SCHEMA-SPEC` |
| **Prompt Number** | `PROMPT 024` |
| **Prompt Title** | Complete Database Schema Design |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **ORM Target** | **Prisma ORM `7.x` (pinned, pending `UDM-01`)** + **`@prisma/adapter-pg`** + **`pg` Pool** |
| **Database Target** | PostgreSQL `18.x` GA *(compatible with `16+`)* |
| **Companion Deliverables** | [`24_COMPLETE_DATABASE_SCHEMA.md`](./24_COMPLETE_DATABASE_SCHEMA.md) · [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md) · [`24_MIGRATION_PLAN.md`](./24_MIGRATION_PLAN.md) |
| **Implementation Status** | **SPECIFICATION ONLY — zero `.prisma` files or Prisma packages added in Prompt 024** |

---

## 1. Prisma `7.x` Compatibility & Architectural Guardrails

### 1.1 Supported vs. Unsupported PostgreSQL Features

| Feature | Prisma `7.x` Native Support | Authoritative Home |
| :--- | :---: | :--- |
| Standard tables, columns, PKs, composite PKs (`@@id`) | Supported | `.prisma` schema |
| Native PG types (`@db.Uuid`, `@db.Timestamptz(3)`, `@db.BigInt`, `@db.Char`, `@db.VarChar`, `@db.JsonB`, `@db.ByteA`, `@db.Numeric`, `@db.Inet`, `@db.Date`) | Supported | `.prisma` schema |
| `citext`, `vector(1536)`, `tsvector` | `Unsupported(...)` only | `.prisma` + typed SQL repository helpers (`$queryRaw` / tagged templates) |
| Foreign keys incl. composite `(tenant_id, fk_id)` FKs | Supported *(when parent declares `@@unique([tenantId, id])`)* | `.prisma` schema |
| Standard `@@unique` & B-tree `@@index` | Supported | `.prisma` schema |
| **Multi-file schema folder (`database/prisma/schema/`)** | Supported (GA) | Recommended 14 domain `.prisma` files |
| **`prisma.config.ts` datasource URL configuration** | **Required in Prisma 7** *(replaces `url`/`directUrl` inside `datasource db`)* | `database/prisma.config.ts` (`PROMPT 025`) |
| **`@prisma/adapter-pg` Driver Adapter** | **Standard in Prisma 7** *(connects through existing `pg.Pool`)* | `server/database/prisma.ts` (`PROMPT 025`) |
| **`ENABLE` / `FORCE ROW LEVEL SECURITY` & `CREATE POLICY`** | **NOT supported** | Custom SQL (`database/rls/*.sql`) + migration SQL |
| **`CHECK (...)` constraints** | **NOT supported** | Custom SQL migration (`--create-only` + edit) |
| **Partial indexes / partial uniques (`WHERE ...`)** | **NOT supported** | Custom SQL migration |
| **Functional unique indexes (`COALESCE(tenant_id, ZERO_UUID)`)** | **NOT supported** | Custom SQL migration |
| **Covering indexes (`INCLUDE (...)`)** | **NOT supported** | Custom SQL migration |
| **`GIN` (`jsonb_path_ops`, `gin_trgm_ops`), `HNSW` (`vector_cosine_ops`)** | **NOT supported** *(for custom opclasses / `WITH (...)`)* | Custom SQL migration |
| **Declarative partitioning (`PARTITION BY RANGE`)** | **NOT supported** | Custom SQL migration + daily `worker-batch` partitioner |
| **Triggers (append-only, `updated_at`, deferred `DR=CR` check)** | **NOT supported** | Custom SQL migration |
| **`REVOKE UPDATE, DELETE` grants & `SECURITY DEFINER` RPCs** | **NOT supported** | Custom SQL migration |

> **Zero Drift Rule (`PROMPT 025`)**: Never run `prisma db push` in staging/production, and never allow `prisma migrate dev` to blindly drop custom SQL partial indexes or RLS policies. Always generate migrations with `prisma migrate dev --create-only`, append custom SQL blocks from [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md), and verify `prisma migrate status` + `CT-04` RLS catalog checks in CI.

### 1.2 Enum Strategy Mapping

Per [`24_COMPLETE_DATABASE_SCHEMA.md`](./24_COMPLETE_DATABASE_SCHEMA.md) §1.6, **all mutable business statuses/types use `VARCHAR(n)` + PostgreSQL `CHECK` constraints** rather than native PostgreSQL `ENUM` types so zero-downtime value additions/deprecations never require blocking metadata rewrites. In Prisma `7.x`, those columns map to `String @db.VarChar(n)`, with **Zod v4 + shared TypeScript `as const` enums in `packages/contracts/`** enforcing exact compile-time and runtime union typing. *(Only immutable technical constants may optionally use Prisma `enum`; none are required at launch.)*

### 1.3 Proposed Directory Layout & Bootstrap Config (`PROMPT 025`)

```text
database/
├── prisma.config.ts              # Prisma 7 datasource URLs (DIRECT_DATABASE_URL for migrate)
├── prisma/
│   └── schema/
│       ├── 00_base.prisma        # generator + datasource block
│       ├── 01_identity.prisma    # Domain 1 (13 models)
│       ├── 02_tenancy_rbac.prisma# Domain 2 (18 models)
│       ├── 03_events.prisma      # Domain 3 (13 models)
│       ├── 04_forms_files.prisma # Domain 4 (13 models)
│       ├── 05_surveys.prisma     # Domain 5 (8 models)
│       ├── 06_ticketing.prisma   # Domain 6 (10 models)
│       ├── 07_attendees.prisma   # Domain 7 (11 models)
│       ├── 08_websites.prisma    # Domain 8 (4 models)
│       ├── 09_workflows.prisma   # Domain 9 (12 models)
│       ├── 10_ai.prisma          # Domain 10 (17 models)
│       ├── 11_payments_billing.prisma # Domain 11 (22 models)
│       ├── 12_docs_crm_integ.prisma   # Domain 12 (27 models)
│       └── 13_analytics_admin_infra.prisma # Domain 13 (18 models)
├── migrations/                   # Versioned Prisma + custom SQL DDL
├── rls/                          # Canonical FORCE RLS policy scripts + CT-04 SQL check
└── seeds/                        # Tier 1 (system), Tier 2 (demo), Tier 3 (test fixtures)
```

```prisma
// 00_base.prisma (Prisma 7.x)
generator client {
  provider = "prisma-client"
  output   = "../../server/database/generated/prisma"
}

datasource db {
  provider = "postgresql"
  // Connection URLs configured in database/prisma.config.ts (Prisma 7 requirement)
}
```

### 1.4 Mandatory `withTenantContext()` Prisma Client Extension Contract

Direct injection of an unwrapped `PrismaClient` into domain services will be forbidden by ESLint / `scripts/check-boundaries.ts` (`ADR-002`, `ADR-003`):

```ts
// Conceptual contract (implemented in PROMPT 025)
export async function withTenantContext<T>(
  prisma: PrismaClient,
  ctx: { tenantId: string; userId?: string; actorType: 'USER' | 'ATTENDEE' | 'SYSTEM' | 'API_KEY' | 'WEBHOOK' },
  fn: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${ctx.tenantId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.current_user_id', ${ctx.userId ?? ''}, true)`;
    await tx.$executeRaw`SELECT set_config('app.current_actor_type', ${ctx.actorType}, true)`;
    return fn(tx);
  });
}
```

---

## 2. Proposed Complete Prisma Models (`186` Models)

> **Conventions**:
> - Model names use `PascalCase` singular; table names mapped via `@@map("snake_case_plural")`; field names use `camelCase` mapped via `@map("snake_case")`.
> - Partitioned tables declare `@@id([id, createdAt])` or `@@id([id, occurredAt])` / `@@id([id, startedAt])` / `@@id([id, attemptedAt])`.
> - Custom SQL markers: `// [SQL-CHK]`, `// [SQL-PART-UQ]`, `// [SQL-FUNC-UQ]`, `// [SQL-GIN]`, `// [SQL-HNSW]`, `// [SQL-PART]`, `// [SQL-IMMUTABLE]`, `// [SQL-RLS]`.

### 2.1 `01_identity.prisma` (`13` models)

```prisma
model User {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  emailNormalized Unsupported("citext") @unique @map("email_normalized")
  emailVerifiedAt DateTime? @map("email_verified_at") @db.Timestamptz(3)
  status          String    @default("ACTIVE") @db.VarChar(24) // [SQL-CHK]
  isPlatformAdmin Boolean   @default(false) @map("is_platform_admin")
  lastLoginAt     DateTime? @map("last_login_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt       DateTime? @map("deleted_at") @db.Timestamptz(3)

  credential            UserCredential?
  profile               UserProfile?
  preferences           UserPreference?
  securitySettings      UserSecuritySetting?
  identities            UserIdentity[]
  mfaFactors            UserMfaFactor[]
  recoveryCodes         UserRecoveryCode[]
  sessions              AuthSession[]
  verificationTokens    AccountVerificationToken[]
  passwordResetTokens   PasswordResetToken[]
  orgMemberships        OrgMembership[]
  workspaceMemberships  WorkspaceMembership[]
  teamMemberships       TeamMembership[]
  eventCollaborations   EventCollaborator[]
  adminImpersonations   ImpersonationSession[] @relation("AdminImpersonator")
  inAppNotifications    InAppNotification[]

  @@map("users")
}

model UserCredential {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId            String    @unique @map("user_id") @db.Uuid
  passwordHash      String    @map("password_hash") @db.Text
  pepperVersion     Int       @default(1) @map("pepper_version") @db.SmallInt
  passwordChangedAt DateTime  @default(now()) @map("password_changed_at") @db.Timestamptz(3)
  failedLoginCount  Int       @default(0) @map("failed_login_count")
  lockedUntil       DateTime? @map("locked_until") @db.Timestamptz(3)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt         DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_credentials")
}

model UserProfile {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId        String   @unique @map("user_id") @db.Uuid
  fullName      String   @map("full_name") @db.VarChar(160)
  displayName   String?  @map("display_name") @db.VarChar(80)
  jobTitle      String?  @map("job_title") @db.VarChar(120)
  phoneE164     String?  @map("phone_e164") @db.VarChar(24)
  avatarFileId  String?  @map("avatar_file_id") @db.Uuid
  locale        String   @default("en-US") @db.VarChar(16)
  timezone      String   @default("UTC") @db.VarChar(64)
  a11yPrefsJson Json     @default("{}") @map("a11y_prefs_jsonb") @db.JsonB
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_profiles")
}

model UserPreference {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId                String   @unique @map("user_id") @db.Uuid
  defaultTenantId       String?  @map("default_tenant_id") @db.Uuid
  defaultWorkspaceId    String?  @map("default_workspace_id") @db.Uuid
  themeMode             String   @default("SYSTEM") @map("theme_mode") @db.VarChar(20)
  dateFormat            String   @default("YYYY-MM-DD") @map("date_format") @db.VarChar(24)
  timeFormat            String   @default("24H") @map("time_format") @db.VarChar(8)
  notificationPrefsJson Json     @default("{}") @map("notification_prefs_jsonb") @db.JsonB
  createdAt             DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  user             User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  defaultTenant    Tenant?    @relation(fields: [defaultTenantId], references: [id], onDelete: SetNull)
  defaultWorkspace Workspace? @relation(fields: [defaultWorkspaceId], references: [id], onDelete: SetNull)

  @@index([defaultTenantId])
  @@map("user_preferences")
}

model UserSecuritySetting {
  id                     String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId                 String    @unique @map("user_id") @db.Uuid
  isMfaEnabled           Boolean   @default(false) @map("is_mfa_enabled")
  mfaEnforcedAt          DateTime? @map("mfa_enforced_at") @db.Timestamptz(3)
  requireStepUpForExport Boolean   @default(false) @map("require_step_up_for_exports")
  lastSecurityReviewAt   DateTime? @map("last_security_review_at") @db.Timestamptz(3)
  knownDeviceHashesJson  Json      @default("[]") @map("known_device_hashes_jsonb") @db.JsonB
  createdAt              DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt              DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_security_settings")
}

model UserIdentity {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId          String    @map("user_id") @db.Uuid
  ssoProviderId   String?   @map("sso_provider_id") @db.Uuid
  provider        String    @db.VarChar(40)
  providerSubject String    @map("provider_subject") @db.VarChar(255)
  providerEmail   Unsupported("citext")? @map("provider_email")
  isEmailVerified Boolean   @default(false) @map("is_email_verified")
  linkedAt        DateTime  @default(now()) @map("linked_at") @db.Timestamptz(3)
  lastUsedAt      DateTime? @map("last_used_at") @db.Timestamptz(3)

  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  ssoProvider SsoProvider? @relation(fields: [ssoProviderId], references: [id], onDelete: SetNull)

  @@unique([provider, providerSubject])
  @@index([userId])
  @@index([ssoProviderId])
  @@map("user_identities")
}

model UserMfaFactor {
  id                   String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId               String    @map("user_id") @db.Uuid
  factorType           String    @map("factor_type") @db.VarChar(20) // [SQL-CHK]
  label                String    @default("Authenticator") @db.VarChar(80)
  totpSecretCiphertext Bytes?    @map("totp_secret_ciphertext")
  kmsKeyId             String?   @map("kms_key_id") @db.VarChar(255)
  encryptionVersion    Int?      @map("encryption_version") @db.SmallInt
  lastUsedTimestep     BigInt?   @map("last_used_timestep")
  credentialId         Bytes?    @map("credential_id")
  webauthnPublicKey    Bytes?    @map("webauthn_public_key")
  signCount            BigInt?   @default(0) @map("sign_count")
  transports           String[]  @default([])
  verifiedAt           DateTime? @map("verified_at") @db.Timestamptz(3)
  lastUsedAt           DateTime? @map("last_used_at") @db.Timestamptz(3)
  createdAt            DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  // [SQL-PART-UQ] (user_id, credential_id) WHERE credential_id IS NOT NULL
  @@index([userId, verifiedAt])
  @@map("user_mfa_factors")
}

model UserRecoveryCode {
  id         String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId     String    @map("user_id") @db.Uuid
  codeHash   String    @map("code_hash") @db.Text
  consumedAt DateTime? @map("consumed_at") @db.Timestamptz(3)
  createdAt  DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, codeHash])
  @@map("user_recovery_codes")
}

model AuthSession {
  id                      String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId                  String    @map("user_id") @db.Uuid
  activeTenantId          String?   @map("active_tenant_id") @db.Uuid
  familyId                String    @map("family_id") @db.Uuid
  refreshTokenHash        String    @unique @map("refresh_token_hash") @db.Text
  previousTokenHash       String?   @map("previous_token_hash") @db.Text
  previousTokenGraceUntil DateTime? @map("previous_token_grace_until") @db.Timestamptz(3)
  ipPrefix                String?   @map("ip_prefix") @db.VarChar(64)
  userAgent               String?   @map("user_agent") @db.VarChar(512)
  mfaVerifiedAt           DateTime? @map("mfa_verified_at") @db.Timestamptz(3)
  expiresAt               DateTime  @map("expires_at") @db.Timestamptz(3)
  lastSeenAt              DateTime  @default(now()) @map("last_seen_at") @db.Timestamptz(3)
  revokedAt               DateTime? @map("revoked_at") @db.Timestamptz(3)
  revokeReason            String?   @map("revoke_reason") @db.VarChar(64)
  createdAt               DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  user         User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  activeTenant Tenant? @relation(fields: [activeTenantId], references: [id], onDelete: SetNull)

  @@index([familyId])
  @@index([expiresAt])
  @@index([activeTenantId])
  @@map("auth_sessions")
}

model AccountVerificationToken {
  id          String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId      String    @map("user_id") @db.Uuid
  tokenType   String    @map("token_type") @db.VarChar(32)
  tokenHash   String    @unique @map("token_hash") @db.Text
  targetEmail Unsupported("citext") @map("target_email")
  expiresAt   DateTime  @map("expires_at") @db.Timestamptz(3)
  consumedAt  DateTime? @map("consumed_at") @db.Timestamptz(3)
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([expiresAt])
  @@map("account_verification_tokens")
}

model PasswordResetToken {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId          String    @map("user_id") @db.Uuid
  tokenHash       String    @unique @map("token_hash") @db.Text
  requestedIpHash String?   @map("requested_ip_hash") @db.Text
  expiresAt       DateTime  @map("expires_at") @db.Timestamptz(3)
  consumedAt      DateTime? @map("consumed_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([expiresAt])
  @@map("password_reset_tokens")
}

model SsoProvider {
  id                     String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  slug                   Unsupported("citext")
  displayName            String   @map("display_name") @db.VarChar(120)
  protocol               String   @db.VarChar(16) // [SQL-CHK]
  entityId               String?  @map("entity_id") @db.VarChar(512)
  ssoUrl                 String?  @map("sso_url") @db.Text
  primaryX509Cert        String?  @map("primary_x509_cert") @db.Text
  secondaryX509Cert      String?  @map("secondary_x509_cert") @db.Text
  clientId               String?  @map("client_id") @db.VarChar(255)
  clientSecretCiphertext Bytes?   @map("client_secret_ciphertext")
  kmsKeyId               String?  @map("kms_key_id") @db.VarChar(255)
  encryptionVersion      Int?     @map("encryption_version") @db.SmallInt
  groupRoleMapJson       Json     @default("{}") @map("group_role_map_jsonb") @db.JsonB
  verifiedDomains        String[] @default([]) @map("verified_domains")
  enforceSso             Boolean  @default(false) @map("enforce_sso")
  isJitEnabled           Boolean  @default(true) @map("is_jit_enabled")
  isEnabled              Boolean  @default(false) @map("is_enabled")
  createdAt              DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt              DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant     Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  identities UserIdentity[]

  @@unique([tenantId, id])
  @@unique([tenantId, slug])
  @@index([tenantId, isEnabled])
  @@map("sso_providers")
}

// [SQL-PART] RANGE (occurred_at) · [SQL-IMMUTABLE] · [SQL-RLS]
model AuthAuditLog {
  id                   String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  occurredAt           DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)
  tenantId             String?  @map("tenant_id") @db.Uuid
  userId               String?  @map("user_id") @db.Uuid
  eventType            String   @map("event_type") @db.VarChar(48)
  outcome              String   @db.VarChar(16)
  failureReason        String?  @map("failure_reason") @db.VarChar(64)
  ipHash               String?  @map("ip_hash") @db.Text
  userAgent            String?  @map("user_agent") @db.VarChar(512)
  correlationId        String?  @map("correlation_id") @db.VarChar(64)
  metadataRedactedJson Json     @default("{}") @map("metadata_redacted_jsonb") @db.JsonB

  @@id([id, occurredAt])
  @@index([tenantId, occurredAt(sort: Desc)])
  @@index([userId, occurredAt(sort: Desc)])
  @@map("auth_audit_logs")
}
```

### 2.2 `02_tenancy_rbac.prisma` (`18` models)

```prisma
model Tenant {
  id                  String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  slug                Unsupported("citext") @unique
  name                String    @db.VarChar(160)
  status              String    @default("PROVISIONING") @db.VarChar(24) // [SQL-CHK]
  dataRegion          String    @default("us-east-1") @map("data_region") @db.VarChar(24)
  defaultCurrency     String    @default("USD") @map("default_currency") @db.Char(3)
  defaultTimezone     String    @default("UTC") @map("default_timezone") @db.VarChar(64)
  trialEndsAt         DateTime? @map("trial_ends_at") @db.Timestamptz(3)
  deletionScheduledAt DateTime? @map("deletion_scheduled_at") @db.Timestamptz(3)
  purgedAt            DateTime? @map("purged_at") @db.Timestamptz(3)
  lockVersion         Int       @default(1) @map("lock_version")
  createdAt           DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt           DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  domains             TenantDomain[]
  entitlements        TenantEntitlement[]
  quotaCounters       TenantQuotaCounter[]
  lifecycleEvents     TenantLifecycleEvent[]
  ssoProviders        SsoProvider[]
  organizations       Organization[]
  workspaces          Workspace[]
  roles               Role[]
  authSessions        AuthSession[]
  userPreferences     UserPreference[]
  aiConfig            AiTenantConfig?
  subscriptions       Subscription[]
  impersonations      ImpersonationSession[]
  abuseTakedowns      AbuseTakedown[]

  @@index([status])
  @@map("tenants")
}

model TenantDomain {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  hostname           Unsupported("citext")
  domainType         String    @map("domain_type") @db.VarChar(24)
  dnsTxtToken        String    @map("dns_txt_token") @db.VarChar(128)
  verificationStatus String    @default("PENDING") @map("verification_status") @db.VarChar(24)
  tlsStatus          String    @default("PENDING") @map("tls_status") @db.VarChar(24)
  isActive           Boolean   @default(false) @map("is_active")
  verifiedAt         DateTime? @map("verified_at") @db.Timestamptz(3)
  lastCheckedAt      DateTime? @map("last_checked_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant     Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  eventSites EventSite[]

  // [SQL-PART-UQ] (hostname) WHERE is_active = true AND verification_status = 'VERIFIED'
  @@unique([tenantId, id])
  @@index([tenantId, domainType])
  @@map("tenant_domains")
}

model TenantEntitlement {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  featureKey     String    @map("feature_key") @db.VarChar(128)
  source         String    @default("PLAN") @db.VarChar(16)
  isEnabled      Boolean   @default(false) @map("is_enabled")
  limitValue     BigInt?   @map("limit_value")
  overrideReason String?   @map("override_reason") @db.VarChar(255)
  expiresAt      DateTime? @map("expires_at") @db.Timestamptz(3)
  updatedAt      DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant  Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  feature FeatureDefinition @relation(fields: [featureKey], references: [key], onDelete: Restrict)

  @@unique([tenantId, featureKey])
  @@map("tenant_entitlements")
}

model TenantQuotaCounter {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  metricKey     String    @map("metric_key") @db.VarChar(64)
  periodStart   DateTime  @map("period_start") @db.Timestamptz(3)
  periodEnd     DateTime? @map("period_end") @db.Timestamptz(3)
  usedValue     BigInt    @default(0) @map("used_value")
  hardLimit     BigInt?   @map("hard_limit")
  softGracePct  Int       @default(10) @map("soft_grace_pct") @db.SmallInt
  alert80SentAt DateTime? @map("alert_80_sent_at") @db.Timestamptz(3)
  alert95SentAt DateTime? @map("alert_95_sent_at") @db.Timestamptz(3)
  alert100SentAt DateTime? @map("alert_100_sent_at") @db.Timestamptz(3)
  updatedAt     DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, metricKey, periodStart])
  @@map("tenant_quota_counters")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model TenantLifecycleEvent {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId     String   @map("tenant_id") @db.Uuid
  actorUserId  String?  @map("actor_user_id") @db.Uuid
  fromState    String?  @map("from_state") @db.VarChar(24)
  toState      String   @map("to_state") @db.VarChar(24)
  reason       String?  @db.VarChar(512)
  ticketRef    String?  @map("ticket_ref") @db.VarChar(64)
  metadataJson Json     @default("{}") @map("metadata_jsonb") @db.JsonB
  occurredAt   DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Restrict)

  @@index([tenantId, occurredAt(sort: Desc)])
  @@map("tenant_lifecycle_events")
}

model Organization {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  slug               Unsupported("citext")
  name               String   @db.VarChar(160)
  legalName          String?  @map("legal_name") @db.VarChar(200)
  taxId              String?  @map("tax_id") @db.VarChar(64)
  websiteUrl         String?  @map("website_url") @db.Text
  logoFileId         String?  @map("logo_file_id") @db.Uuid
  billingAddressJson Json     @default("{}") @map("billing_address_jsonb") @db.JsonB
  brandDefaultsJson  Json     @default("{}") @map("brand_defaults_jsonb") @db.JsonB
  lockVersion        Int      @default(1) @map("lock_version")
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant      Tenant          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  departments Department[]
  workspaces  Workspace[]
  teams       Team[]
  memberships OrgMembership[]
  invitations Invitation[]

  @@unique([tenantId, id])
  @@unique([tenantId, slug])
  @@map("organizations")
}

model Department {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  organizationId     String   @map("organization_id") @db.Uuid
  parentDepartmentId String?  @map("parent_department_id") @db.Uuid
  slug               Unsupported("citext")
  name               String   @db.VarChar(120)
  depth              Int      @default(1) @db.SmallInt // [SQL-CHK] BETWEEN 1 AND 3
  materializedPath   String   @map("materialized_path") @db.VarChar(256)
  costCenterCode     String?  @map("cost_center_code") @db.VarChar(64)
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  organization Organization @relation(fields: [tenantId, organizationId], references: [tenantId, id], onDelete: Cascade)
  parent       Department?  @relation("DepartmentTree", fields: [tenantId, parentDepartmentId], references: [tenantId, id], onDelete: Restrict)
  children     Department[] @relation("DepartmentTree")
  workspaces   Workspace[]

  @@unique([tenantId, id])
  @@unique([tenantId, organizationId, slug])
  @@index([tenantId, parentDepartmentId])
  @@index([tenantId, materializedPath])
  @@map("departments")
}

model Workspace {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  organizationId String    @map("organization_id") @db.Uuid
  departmentId   String?   @map("department_id") @db.Uuid
  slug           Unsupported("citext")
  name           String    @db.VarChar(120)
  status         String    @default("ACTIVE") @db.VarChar(16)
  budgetCapMinor BigInt?   @map("budget_cap_minor")
  currencyCode   String    @default("USD") @map("currency_code") @db.Char(3)
  brandKitJson   Json      @default("{}") @map("brand_kit_jsonb") @db.JsonB
  lockVersion    Int       @default(1) @map("lock_version")
  archivedAt     DateTime? @map("archived_at") @db.Timestamptz(3)
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant           Tenant                @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  organization     Organization          @relation(fields: [tenantId, organizationId], references: [tenantId, id], onDelete: Restrict)
  department       Department?           @relation(fields: [tenantId, departmentId], references: [tenantId, id], onDelete: SetNull)
  memberships      WorkspaceMembership[]
  teams            Team[]
  venues           Venue[]
  events           Event[]
  forms            Form[]
  workflows        Workflow[]
  userPreferences  UserPreference[]

  @@unique([tenantId, id])
  @@unique([tenantId, slug])
  @@index([tenantId, organizationId, status])
  @@map("workspaces")
}

model Team {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  organizationId String   @map("organization_id") @db.Uuid
  workspaceId    String?  @map("workspace_id") @db.Uuid
  slug           Unsupported("citext")
  name           String   @db.VarChar(120)
  description    String?  @db.VarChar(512)
  teamType       String   @default("OPERATIONS") @map("team_type") @db.VarChar(32)
  createdAt      DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  organization Organization     @relation(fields: [tenantId, organizationId], references: [tenantId, id], onDelete: Cascade)
  workspace    Workspace?       @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: SetNull)
  members      TeamMembership[]

  @@unique([tenantId, id])
  @@unique([tenantId, slug])
  @@map("teams")
}

model TeamMembership {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId  String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  teamId    String   @map("team_id") @db.Uuid
  userId    String   @map("user_id") @db.Uuid
  teamRole  String   @default("MEMBER") @map("team_role") @db.VarChar(16)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  team Team @relation(fields: [tenantId, teamId], references: [tenantId, id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([tenantId, teamId, userId])
  @@index([tenantId, userId])
  @@map("team_memberships")
}

model OrgMembership {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  organizationId  String   @map("organization_id") @db.Uuid
  userId          String   @map("user_id") @db.Uuid
  roleId          String   @map("role_id") @db.Uuid
  status          String   @default("ACTIVE") @db.VarChar(16)
  invitedByUserId String?  @map("invited_by_user_id") @db.Uuid
  joinedAt        DateTime @default(now()) @map("joined_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  organization Organization @relation(fields: [tenantId, organizationId], references: [tenantId, id], onDelete: Cascade)
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  role         Role         @relation(fields: [roleId], references: [id], onDelete: Restrict)

  @@unique([tenantId, organizationId, userId])
  @@index([userId, status])
  @@index([tenantId, roleId])
  @@map("org_memberships")
}

model WorkspaceMembership {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String   @map("workspace_id") @db.Uuid
  userId      String   @map("user_id") @db.Uuid
  roleId      String   @map("role_id") @db.Uuid
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt   DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  workspace Workspace @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  role      Role      @relation(fields: [roleId], references: [id], onDelete: Restrict)

  @@unique([tenantId, workspaceId, userId])
  @@index([tenantId, userId])
  @@map("workspace_memberships")
}

model Invitation {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  organizationId  String    @map("organization_id") @db.Uuid
  emailNormalized Unsupported("citext") @map("email_normalized")
  roleId          String    @map("role_id") @db.Uuid
  workspaceIds    String[]  @default([]) @map("workspace_ids") @db.Uuid
  teamIds         String[]  @default([]) @map("team_ids") @db.Uuid
  tokenHash       String    @unique @map("token_hash") @db.Text
  status          String    @default("PENDING") @db.VarChar(16)
  invitedByUserId String?   @map("invited_by_user_id") @db.Uuid
  expiresAt       DateTime  @map("expires_at") @db.Timestamptz(3)
  acceptedAt      DateTime? @map("accepted_at") @db.Timestamptz(3)
  revokedAt       DateTime? @map("revoked_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  organization Organization @relation(fields: [tenantId, organizationId], references: [tenantId, id], onDelete: Cascade)
  role         Role         @relation(fields: [roleId], references: [id], onDelete: Restrict)

  // [SQL-PART-UQ] (tenant_id, organization_id, email_normalized) WHERE status = 'PENDING'
  @@index([tenantId, status, expiresAt])
  @@map("invitations")
}

model Permission {
  key         String  @id @db.VarChar(128)
  domain      String  @db.VarChar(32)
  description String  @db.VarChar(255)
  isSensitive Boolean @default(false) @map("is_sensitive")
  isPiiUnmask Boolean @default(false) @map("is_pii_unmask")

  rolePermissions RolePermission[]

  @@index([domain])
  @@map("permissions")
}

model Role {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  code           String   @db.VarChar(64)
  name           String   @db.VarChar(120)
  scope          String   @default("ORG") @db.VarChar(16)
  isSystem       Boolean  @default(false) @map("is_system")
  maskPiiDefault Boolean  @default(true) @map("mask_pii_default")
  description    String?  @db.VarChar(512)
  createdAt      DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant               Tenant?               @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  rolePermissions      RolePermission[]
  orgMemberships       OrgMembership[]
  workspaceMemberships WorkspaceMembership[]
  invitations          Invitation[]
  eventCollaborators   EventCollaborator[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), code)
  @@index([tenantId, scope])
  @@map("roles")
}

model RolePermission {
  roleId        String   @map("role_id") @db.Uuid
  permissionKey String   @map("permission_key") @db.VarChar(128)
  tenantId      String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionKey], references: [key], onDelete: Restrict)

  @@id([roleId, permissionKey])
  @@index([permissionKey])
  @@map("role_permissions")
}

model ResourceAcl {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  resourceType    String    @map("resource_type") @db.VarChar(32)
  resourceId      String    @map("resource_id") @db.Uuid
  principalType   String    @map("principal_type") @db.VarChar(16)
  principalId     String    @map("principal_id") @db.Uuid
  accessLevel     String    @map("access_level") @db.VarChar(16)
  grantedByUserId String?   @map("granted_by_user_id") @db.Uuid
  expiresAt       DateTime? @map("expires_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  @@unique([tenantId, resourceType, resourceId, principalType, principalId])
  @@index([tenantId, principalType, principalId, resourceType])
  @@map("resource_acls")
}

// [SQL-PART] RANGE (occurred_at) · [SQL-IMMUTABLE] · [SQL-RLS]
model OrgAuditLog {
  id            String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  occurredAt    DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)
  tenantId      String   @map("tenant_id") @db.Uuid
  actorUserId   String?  @map("actor_user_id") @db.Uuid
  action        String   @db.VarChar(64)
  targetType    String   @map("target_type") @db.VarChar(32)
  targetId      String?  @map("target_id") @db.Uuid
  beforeJson    Json?    @map("before_jsonb") @db.JsonB
  afterJson     Json?    @map("after_jsonb") @db.JsonB
  ipHash        String?  @map("ip_hash") @db.Text
  userAgent     String?  @map("user_agent") @db.VarChar(512)
  correlationId String?  @map("correlation_id") @db.VarChar(64)

  @@id([id, occurredAt])
  @@index([tenantId, occurredAt(sort: Desc)])
  @@map("org_audit_logs")
}
```

### 2.3 `03_events.prisma` (`13` models)

```prisma
model EventCategory {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId  String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  parentId  String?  @map("parent_id") @db.Uuid
  slug      Unsupported("citext")
  name      String   @db.VarChar(100)
  colorHex  String?  @map("color_hex") @db.Char(7)
  icon      String?  @db.VarChar(48)
  sortOrder Int      @default(0) @map("sort_order")
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  parent     EventCategory?      @relation("EventCatTree", fields: [tenantId, parentId], references: [tenantId, id], onDelete: SetNull)
  children   EventCategory[]     @relation("EventCatTree")
  eventLinks EventCategoryLink[]

  @@unique([tenantId, id])
  @@unique([tenantId, slug])
  @@map("event_categories")
}

model Venue {
  id                      String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId             String   @map("workspace_id") @db.Uuid
  slug                    Unsupported("citext")
  venueType               String   @default("PHYSICAL") @map("venue_type") @db.VarChar(16)
  name                    String   @db.VarChar(160)
  addressJson             Json     @default("{}") @map("address_jsonb") @db.JsonB
  geoLat                  Decimal? @map("geo_lat") @db.Decimal(9, 6)
  geoLng                  Decimal? @map("geo_lng") @db.Decimal(9, 6)
  timezone                String   @default("UTC") @db.VarChar(64)
  maxCapacity             Int?     @map("max_capacity")
  accessibilityNotes      String?  @map("accessibility_notes") @db.Text
  virtualPlatformMetaJson Json     @default("{}") @map("virtual_platform_meta_jsonb") @db.JsonB
  createdAt               DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt               DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  workspace Workspace      @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: Restrict)
  events    Event[]
  sessions  EventSession[]

  @@unique([tenantId, id])
  @@unique([tenantId, workspaceId, slug])
  @@map("venues")
}

model Event {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId        String    @map("workspace_id") @db.Uuid
  venueId            String?   @map("venue_id") @db.Uuid
  registrationFormId String?   @map("registration_form_id") @db.Uuid
  templateId         String?   @map("template_id") @db.Uuid
  slug               Unsupported("citext")
  title              String    @db.VarChar(200)
  subtitle           String?   @db.VarChar(300)
  descriptionHtml    String?   @map("description_html") @db.Text
  eventFormat        String    @default("IN_PERSON") @map("event_format") @db.VarChar(16)
  status             String    @default("DRAFT") @db.VarChar(24) // [SQL-CHK]
  visibility         String    @default("PUBLIC") @db.VarChar(16)
  startAt            DateTime  @map("start_at") @db.Timestamptz(3)
  endAt              DateTime  @map("end_at") @db.Timestamptz(3) // [SQL-CHK] end_at > start_at
  timezone           String    @default("UTC") @db.VarChar(64)
  capacity           Int?
  regOpenAt          DateTime? @map("reg_open_at") @db.Timestamptz(3)
  regCloseAt         DateTime? @map("reg_close_at") @db.Timestamptz(3)
  virtualJoinUrl     String?   @map("virtual_join_url") @db.Text
  bannerFileId       String?   @map("banner_file_id") @db.Uuid
  searchTsv          Unsupported("tsvector")? @map("search_tsv")
  publishedAt        DateTime? @map("published_at") @db.Timestamptz(3)
  lockVersion        Int       @default(1) @map("lock_version")
  createdByUserId    String?   @map("created_by_user_id") @db.Uuid
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt          DateTime? @map("deleted_at") @db.Timestamptz(3)

  workspace        Workspace           @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: Restrict)
  venue            Venue?              @relation(fields: [tenantId, venueId], references: [tenantId, id], onDelete: SetNull)
  registrationForm Form?               @relation("EventRegForm", fields: [tenantId, registrationFormId], references: [tenantId, id], onDelete: SetNull)
  template         EventTemplate?      @relation(fields: [templateId], references: [id], onDelete: SetNull)
  settings         EventSetting?
  categoryLinks    EventCategoryLink[]
  tracks           EventTrack[]
  sessions         EventSession[]
  speakers         EventSpeaker[]
  sponsors         EventSponsor[]
  collaborators    EventCollaborator[]
  statusHistory    EventStatusHistory[]
  linkedForms      Form[]              @relation("FormLinkedEvent")
  surveys          Survey[]
  polls            Poll[]
  ticketTypes      TicketType[]
  promoCodes       PromoCode[]
  regSessions      RegistrationSession[]
  orders           Order[]
  waitlistEntries  WaitlistEntry[]
  issuedTickets    IssuedTicket[]
  attendees        EventAttendee[]
  attendeeGroups   AttendeeGroup[]
  badgeTemplates   BadgeTemplate[]
  checkinLogs      CheckinLog[]
  deviceSessions   CheckinDeviceSession[]
  site             EventSite?
  knowledgeBases   AiKnowledgeBase[]
  escalations      AiSupportEscalation[]
  insights         AiBusinessInsight[]
  contentDrafts    AiContentDraft[]
  campaigns        Campaign[]

  // [SQL-PART-UQ] (tenant_id, slug) WHERE deleted_at IS NULL
  // [SQL-GIN] search_tsv · title gin_trgm_ops
  @@unique([tenantId, id])
  @@index([tenantId, workspaceId, status, startAt(sort: Desc)])
  @@map("events")
}

model EventCategoryLink {
  eventId     String @map("event_id") @db.Uuid
  categoryId  String @map("category_id") @db.Uuid
  tenantId    String @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String @map("workspace_id") @db.Uuid

  event    Event         @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  category EventCategory @relation(fields: [tenantId, categoryId], references: [tenantId, id], onDelete: Cascade)

  @@id([eventId, categoryId])
  @@index([tenantId, categoryId])
  @@map("event_category_links")
}

model EventSetting {
  id                       String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                 String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId              String   @map("workspace_id") @db.Uuid
  eventId                  String   @map("event_id") @db.Uuid
  allowWaitlist            Boolean  @default(true) @map("allow_waitlist")
  allowTicketTransfers     Boolean  @default(true) @map("allow_ticket_transfers")
  transferCutoffHours      Int      @default(24) @map("transfer_cutoff_hours")
  allowCancellations       Boolean  @default(false) @map("allow_cancellations")
  refundPolicyJson         Json     @default("{}") @map("refund_policy_jsonb") @db.JsonB
  checkinMode              String   @default("SINGLE") @map("checkin_mode") @db.VarChar(16)
  requireApprovalToPublish Boolean  @default(false) @map("require_approval_to_publish")
  enableAiSupport          Boolean  @default(false) @map("enable_ai_support")
  localeCodes              String[] @default(["en-US"]) @map("locale_codes")
  customMetaJson           Json     @default("{}") @map("custom_meta_jsonb") @db.JsonB
  updatedAt                DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event Event @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)

  @@unique([tenantId, eventId])
  @@map("event_settings")
}

model EventTrack {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String   @map("workspace_id") @db.Uuid
  eventId     String   @map("event_id") @db.Uuid
  slug        Unsupported("citext")
  name        String   @db.VarChar(120)
  colorHex    String?  @map("color_hex") @db.Char(7)
  sortOrder   Int      @default(0) @map("sort_order")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  event    Event          @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  sessions EventSession[]

  @@unique([tenantId, id])
  @@unique([eventId, slug])
  @@map("event_tracks")
}

model EventSession {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId         String   @map("workspace_id") @db.Uuid
  eventId             String   @map("event_id") @db.Uuid
  trackId             String?  @map("track_id") @db.Uuid
  venueId             String?  @map("venue_id") @db.Uuid
  title               String   @db.VarChar(200)
  description         String?  @db.Text
  sessionType         String   @default("TALK") @map("session_type") @db.VarChar(24)
  roomName            String?  @map("room_name") @db.VarChar(120)
  virtualUrl          String?  @map("virtual_url") @db.Text
  startAt             DateTime @map("start_at") @db.Timestamptz(3)
  endAt               DateTime @map("end_at") @db.Timestamptz(3)
  capacity            Int?
  allowWaitlist       Boolean  @default(false) @map("allow_waitlist")
  requiresTicketTypes String[] @default([]) @map("requires_ticket_types") @db.Uuid
  ceCredits           Decimal? @map("ce_credits") @db.Decimal(5, 2)
  createdAt           DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt           DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event           Event                  @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  track           EventTrack?            @relation(fields: [tenantId, trackId], references: [tenantId, id], onDelete: SetNull)
  venue           Venue?                 @relation(fields: [tenantId, venueId], references: [tenantId, id], onDelete: SetNull)
  sessionSpeakers EventSessionSpeaker[]
  attendanceLogs  SessionAttendanceLog[]
  surveyResponses SurveyResponse[]
  polls           Poll[]
  bookmarks       AttendeeBookmark[]

  @@unique([tenantId, id])
  @@index([tenantId, eventId, startAt])
  @@map("event_sessions")
}

model EventSpeaker {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  eventId         String   @map("event_id") @db.Uuid
  contactId       String?  @map("contact_id") @db.Uuid
  photoFileId     String?  @map("photo_file_id") @db.Uuid
  fullName        String   @map("full_name") @db.VarChar(160)
  title           String?  @db.VarChar(140)
  organization    String?  @db.VarChar(160)
  bio             String?  @db.Text
  socialLinksJson Json     @default("{}") @map("social_links_jsonb") @db.JsonB
  isFeatured      Boolean  @default(false) @map("is_featured")
  sortOrder       Int      @default(0) @map("sort_order")
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event           Event                 @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  contact         CrmContact?           @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: SetNull)
  sessionSpeakers EventSessionSpeaker[]

  @@unique([tenantId, id])
  @@index([tenantId, eventId, isFeatured(sort: Desc), sortOrder])
  @@map("event_speakers")
}

model EventSessionSpeaker {
  sessionId   String @map("session_id") @db.Uuid
  speakerId   String @map("speaker_id") @db.Uuid
  tenantId    String @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String @map("workspace_id") @db.Uuid
  speakerRole String @default("PANELIST") @map("speaker_role") @db.VarChar(24)
  sortOrder   Int    @default(0) @map("sort_order")

  session EventSession @relation(fields: [tenantId, sessionId], references: [tenantId, id], onDelete: Cascade)
  speaker EventSpeaker @relation(fields: [tenantId, speakerId], references: [tenantId, id], onDelete: Cascade)

  @@id([sessionId, speakerId])
  @@map("event_session_speakers")
}

model EventSponsor {
  id                     String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId            String   @map("workspace_id") @db.Uuid
  eventId                String   @map("event_id") @db.Uuid
  companyId              String?  @map("company_id") @db.Uuid
  logoFileId             String?  @map("logo_file_id") @db.Uuid
  name                   String   @db.VarChar(160)
  tier                   String   @default("PARTNER") @db.VarChar(24)
  websiteUrl             String?  @map("website_url") @db.Text
  boothNumber            String?  @map("booth_number") @db.VarChar(32)
  sponsorshipAmountMinor BigInt?  @map("sponsorship_amount_minor")
  currencyCode           String   @default("USD") @map("currency_code") @db.Char(3)
  isVisible              Boolean  @default(true) @map("is_visible")
  sortOrder              Int      @default(0) @map("sort_order")
  createdAt              DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  event   Event       @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  company CrmCompany? @relation(fields: [tenantId, companyId], references: [tenantId, id], onDelete: SetNull)

  @@index([tenantId, eventId, tier, sortOrder])
  @@map("event_sponsors")
}

model EventCollaborator {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId   String   @map("workspace_id") @db.Uuid
  eventId       String   @map("event_id") @db.Uuid
  userId        String   @map("user_id") @db.Uuid
  roleId        String   @map("role_id") @db.Uuid
  addedByUserId String?  @map("added_by_user_id") @db.Uuid
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  event Event @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  role  Role  @relation(fields: [roleId], references: [id], onDelete: Restrict)

  @@unique([eventId, userId])
  @@map("event_collaborators")
}

model EventTemplate {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  workspaceId   String?  @map("workspace_id") @db.Uuid
  slug          Unsupported("citext")
  name          String   @db.VarChar(160)
  category      String   @default("CONFERENCE") @db.VarChar(64)
  description   String?  @db.Text
  blueprintJson Json     @default("{}") @map("blueprint_jsonb") @db.JsonB
  isFeatured    Boolean  @default(false) @map("is_featured")
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  events Event[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), slug)
  @@map("event_templates")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model EventStatusHistory {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String   @map("tenant_id") @db.Uuid
  workspaceId           String   @map("workspace_id") @db.Uuid
  eventId               String   @map("event_id") @db.Uuid
  actorUserId           String?  @map("actor_user_id") @db.Uuid
  fromStatus            String?  @map("from_status") @db.VarChar(24)
  toStatus              String   @map("to_status") @db.VarChar(24)
  reason                String?  @db.VarChar(512)
  checklistSnapshotJson Json     @default("{}") @map("checklist_snapshot_jsonb") @db.JsonB
  occurredAt            DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  event Event @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)

  @@index([tenantId, eventId, occurredAt(sort: Desc)])
  @@map("event_status_history")
}
```

### 2.4 `04_forms_files.prisma` (`13` models)

```prisma
model FormTheme {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  workspaceId        String?  @map("workspace_id") @db.Uuid
  slug               Unsupported("citext")
  name               String   @db.VarChar(120)
  tokensJson         Json     @default("{}") @map("tokens_jsonb") @db.JsonB
  logoFileId         String?  @map("logo_file_id") @db.Uuid
  customCssSanitized String?  @map("custom_css_sanitized") @db.Text
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  forms Form[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), slug)
  @@map("form_themes")
}

model Form {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  eventId               String?   @map("event_id") @db.Uuid
  themeId               String?   @map("theme_id") @db.Uuid
  templateId            String?   @map("template_id") @db.Uuid
  activeVersionId       String?   @map("active_version_id") @db.Uuid
  slug                  Unsupported("citext")
  title                 String    @db.VarChar(200)
  description           String?   @db.Text
  formKind              String    @default("CLASSIC") @map("form_kind") @db.VarChar(24)
  status                String    @default("DRAFT") @db.VarChar(16)
  draftSchemaJson       Json      @default("{}") @map("draft_schema_jsonb") @db.JsonB
  submissionLimit       Int?      @map("submission_limit")
  closesAt              DateTime? @map("closes_at") @db.Timestamptz(3)
  requiresCaptcha       Boolean   @default(true) @map("requires_captcha")
  allowSaveContinue     Boolean   @default(false) @map("allow_save_continue")
  totalSubmissionsCount BigInt    @default(0) @map("total_submissions_count")
  lockVersion           Int       @default(1) @map("lock_version")
  createdByUserId       String?   @map("created_by_user_id") @db.Uuid
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt             DateTime? @map("deleted_at") @db.Timestamptz(3)

  workspace           Workspace                  @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: Restrict)
  event               Event?                     @relation("FormLinkedEvent", fields: [tenantId, eventId], references: [tenantId, id], onDelete: SetNull)
  registrationEvents  Event[]                    @relation("EventRegForm")
  theme               FormTheme?                 @relation(fields: [themeId], references: [id], onDelete: SetNull)
  template            FormTemplate?              @relation(fields: [templateId], references: [id], onDelete: SetNull)
  activeVersion       FormVersion?               @relation("FormActiveVersion", fields: [tenantId, activeVersionId], references: [tenantId, id], onDelete: SetNull)
  versions            FormVersion[]              @relation("FormAllVersions")
  sections            FormSection[]
  fields              FormField[]
  logicRules          FormLogicRule[]
  crmMappings         FormFieldCrmMapping[]
  drafts              FormDraft[]
  survey              Survey?
  optimizationReports AiFormOptimizationReport[]

  // [SQL-PART-UQ] (tenant_id, slug) WHERE deleted_at IS NULL
  @@unique([tenantId, id])
  @@index([tenantId, workspaceId, status, updatedAt(sort: Desc)])
  @@map("forms")
}

// [SQL-IMMUTABLE] post-publish · [SQL-RLS]
model FormVersion {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String   @map("tenant_id") @db.Uuid
  workspaceId       String   @map("workspace_id") @db.Uuid
  formId            String   @map("form_id") @db.Uuid
  versionNumber     Int      @map("version_number")
  schemaJson        Json     @map("schema_jsonb") @db.JsonB
  schemaHash        String   @map("schema_hash") @db.Char(64)
  isPublished       Boolean  @default(true) @map("is_published")
  changeSummary     String?  @map("change_summary") @db.VarChar(300)
  publishedByUserId String?  @map("published_by_user_id") @db.Uuid
  publishedAt       DateTime @default(now()) @map("published_at") @db.Timestamptz(3)

  form           Form        @relation("FormAllVersions", fields: [tenantId, formId], references: [tenantId, id], onDelete: Restrict)
  activeForForms Form[]      @relation("FormActiveVersion")
  drafts         FormDraft[]

  @@unique([tenantId, id])
  @@unique([formId, versionNumber])
  @@map("form_versions")
}

model FormSection {
  id              String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String  @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String  @map("workspace_id") @db.Uuid
  formId          String  @map("form_id") @db.Uuid
  parentSectionId String? @map("parent_section_id") @db.Uuid
  sectionKey      String  @map("section_key") @db.VarChar(80)
  title           String  @default("") @db.VarChar(200)
  sectionType     String  @default("PAGE") @map("section_type") @db.VarChar(24)
  pageIndex       Int     @default(0) @map("page_index")
  sortOrder       Int     @default(0) @map("sort_order")

  form     Form          @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)
  parent   FormSection?  @relation("SectionTree", fields: [tenantId, parentSectionId], references: [tenantId, id], onDelete: Cascade)
  children FormSection[] @relation("SectionTree")
  fields   FormField[]

  @@unique([tenantId, id])
  @@unique([formId, sectionKey])
  @@map("form_sections")
}

model FormField {
  id                String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String  @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId       String  @map("workspace_id") @db.Uuid
  formId            String  @map("form_id") @db.Uuid
  sectionId         String? @map("section_id") @db.Uuid
  fieldKey          String  @map("field_key") @db.VarChar(80)
  fieldType         String  @map("field_type") @db.VarChar(40)
  label             String  @db.VarChar(300)
  isRequired        Boolean @default(false) @map("is_required")
  isHiddenDefault   Boolean @default(false) @map("is_hidden_default")
  piiClassification String  @default("NONE") @map("pii_classification") @db.VarChar(16)
  isIndexedForBi    Boolean @default(false) @map("is_indexed_for_bi")
  validationJson    Json    @default("{}") @map("validation_jsonb") @db.JsonB
  optionsJson       Json?   @map("options_jsonb") @db.JsonB
  sortOrder         Int     @default(0) @map("sort_order")

  form    Form         @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)
  section FormSection? @relation(fields: [tenantId, sectionId], references: [tenantId, id], onDelete: SetNull)

  @@unique([formId, fieldKey])
  @@map("form_fields")
}

model FormLogicRule {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId      String   @map("workspace_id") @db.Uuid
  formId           String   @map("form_id") @db.Uuid
  ruleKey          String   @map("rule_key") @db.VarChar(80)
  ruleType         String   @map("rule_type") @db.VarChar(24)
  conditionAstJson Json     @map("condition_ast_jsonb") @db.JsonB
  actionJson       Json     @map("action_jsonb") @db.JsonB
  priority         Int      @default(0)
  isEnabled        Boolean  @default(true) @map("is_enabled")
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  form Form @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)

  @@unique([formId, ruleKey])
  @@map("form_logic_rules")
}

model FormFieldCrmMapping {
  id              String @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String @map("workspace_id") @db.Uuid
  formId          String @map("form_id") @db.Uuid
  fieldKey        String @map("field_key") @db.VarChar(80)
  crmTargetEntity String @default("CONTACT") @map("crm_target_entity") @db.VarChar(16)
  crmTargetField  String @map("crm_target_field") @db.VarChar(80)
  upsertStrategy  String @default("OVERWRITE_IF_SET") @map("upsert_strategy") @db.VarChar(24)

  form Form @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)

  @@unique([formId, fieldKey, crmTargetEntity, crmTargetField])
  @@map("form_field_crm_mappings")
}

model FormTemplate {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  slug        Unsupported("citext")
  name        String   @db.VarChar(160)
  category    String   @default("EVENT") @db.VarChar(64)
  formKind    String   @default("CLASSIC") @map("form_kind") @db.VarChar(24)
  description String?  @db.Text
  schemaJson  Json     @default("{}") @map("schema_jsonb") @db.JsonB
  isFeatured  Boolean  @default(false) @map("is_featured")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt   DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  forms Form[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), slug)
  @@map("form_templates")
}

model FormDraft {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId        String   @map("workspace_id") @db.Uuid
  formId             String   @map("form_id") @db.Uuid
  formVersionId      String   @map("form_version_id") @db.Uuid
  resumeTokenHash    String   @unique @map("resume_token_hash") @db.Text
  respondentEmail    Unsupported("citext")? @map("respondent_email")
  partialAnswersJson Json     @default("{}") @map("partial_answers_jsonb") @db.JsonB
  currentPage        Int      @default(0) @map("current_page")
  expiresAt          DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  form        Form        @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)
  formVersion FormVersion @relation(fields: [tenantId, formVersionId], references: [tenantId, id], onDelete: Restrict)

  @@index([expiresAt])
  @@map("form_drafts")
}

// [SQL-PART] RANGE (created_at) · [SQL-RLS] · [SQL-GIN] answers_jsonb jsonb_path_ops
model FormSubmission {
  id              String    @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  tenantId        String    @map("tenant_id") @db.Uuid
  workspaceId     String    @map("workspace_id") @db.Uuid
  formId          String    @map("form_id") @db.Uuid
  formVersionId   String    @map("form_version_id") @db.Uuid
  eventId         String?   @map("event_id") @db.Uuid
  contactId       String?   @map("contact_id") @db.Uuid
  idempotencyKey  String?   @map("idempotency_key") @db.VarChar(128)
  status          String    @default("SUBMITTED") @db.VarChar(16)
  answersJson     Json      @default("{}") @map("answers_jsonb") @db.JsonB
  computedJson    Json      @default("{}") @map("computed_jsonb") @db.JsonB
  utmJson         Json      @default("{}") @map("utm_jsonb") @db.JsonB
  submitterIpHash String?   @map("submitter_ip_hash") @db.Text
  userAgent       String?   @map("user_agent") @db.VarChar(512)
  durationSeconds Int?      @map("duration_seconds")
  updatedAt       DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt       DateTime? @map("deleted_at") @db.Timestamptz(3)

  // [SQL-PART-UQ] (tenant_id, form_id, idempotency_key, created_at) WHERE idempotency_key IS NOT NULL
  @@id([id, createdAt])
  @@index([tenantId, formId, createdAt(sort: Desc)])
  @@map("form_submissions")
}

// [SQL-PART] RANGE (created_at) · [SQL-RLS]
model FormSubmissionAnswer {
  id           String    @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  tenantId     String    @map("tenant_id") @db.Uuid
  workspaceId  String    @map("workspace_id") @db.Uuid
  submissionId String    @map("submission_id") @db.Uuid
  formId       String    @map("form_id") @db.Uuid
  fieldKey     String    @map("field_key") @db.VarChar(80)
  rowIndex     Int       @default(0) @map("row_index")
  valueText    String?   @map("value_text") @db.Text
  valueNumber  Decimal?  @map("value_number") @db.Decimal(20, 6)
  valueBool    Boolean?  @map("value_bool")
  valueDate    DateTime? @map("value_date") @db.Timestamptz(3)
  valueJson    Json?     @map("value_jsonb") @db.JsonB

  @@id([id, createdAt])
  @@unique([submissionId, fieldKey, rowIndex, createdAt])
  @@map("form_submission_answers")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model FormSubmissionRevision {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String   @map("tenant_id") @db.Uuid
  workspaceId         String   @map("workspace_id") @db.Uuid
  submissionId        String   @map("submission_id") @db.Uuid
  editorUserId        String?  @map("editor_user_id") @db.Uuid
  previousAnswersJson Json     @map("previous_answers_jsonb") @db.JsonB
  newAnswersJson      Json     @map("new_answers_jsonb") @db.JsonB
  editReason          String?  @map("edit_reason") @db.VarChar(300)
  editedAt            DateTime @default(now()) @map("edited_at") @db.Timestamptz(3)

  @@index([tenantId, submissionId, editedAt(sort: Desc)])
  @@map("form_submission_revisions")
}

model FileObject {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId      String?   @map("workspace_id") @db.Uuid
  ownerEntityType  String    @map("owner_entity_type") @db.VarChar(40)
  ownerEntityId    String?   @map("owner_entity_id") @db.Uuid
  bucket           String    @default("QUARANTINE") @db.VarChar(32)
  objectKey        String    @map("object_key") @db.VarChar(512)
  originalFilename String    @map("original_filename") @db.VarChar(255)
  declaredMime     String    @map("declared_mime") @db.VarChar(128)
  detectedMime     String?   @map("detected_mime") @db.VarChar(128)
  byteSize         BigInt    @map("byte_size")
  sha256Checksum   String?   @map("sha256_checksum") @db.Char(64)
  scanStatus       String    @default("PENDING") @map("scan_status") @db.VarChar(16)
  scanDetail       String?   @map("scan_detail") @db.VarChar(255)
  uploadedByUserId String?   @map("uploaded_by_user_id") @db.Uuid
  expiresAt        DateTime? @map("expires_at") @db.Timestamptz(3)
  scannedAt        DateTime? @map("scanned_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  kbDocuments    AiKbDocument[]
  invoices       Invoice[]
  creditNotes    CreditNote[]
  generatedDocs  GeneratedDoc[]
  sealedEsigns   EsignEnvelope[] @relation("SealedFile")
  signerSigs     EsignSigner[]
  asyncExports   AsyncExport[]
  dsrProofs      DsrRequest[]

  @@unique([tenantId, id])
  @@unique([bucket, objectKey])
  @@index([tenantId, ownerEntityType, ownerEntityId])
  @@map("file_objects")
}
```

### 2.5 `05_surveys.prisma` (`8` models)

```prisma
model Survey {
  id                     String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId            String   @map("workspace_id") @db.Uuid
  formId                 String   @map("form_id") @db.Uuid
  eventId                String?  @map("event_id") @db.Uuid
  surveyMode             String   @default("STANDARD") @map("survey_mode") @db.VarChar(16)
  isAnonymous            Boolean  @default(false) @map("is_anonymous")
  randomizeQuestions     Boolean  @default(false) @map("randomize_questions")
  randomizeChoices       Boolean  @default(false) @map("randomize_choices")
  pipingEnabled          Boolean  @default(false) @map("piping_enabled")
  allowMultipleResponses Boolean  @default(false) @map("allow_multiple_responses")
  createdAt              DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt              DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  form       Form             @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)
  event      Event?           @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: SetNull)
  questions  SurveyQuestion[]
  responses  SurveyResponse[]
  quizConfig QuizConfig?
  quizKeys   QuizKey[]
  attempts   QuizAttempt[]

  @@unique([tenantId, id])
  @@unique([tenantId, formId])
  @@map("surveys")
}

model SurveyQuestion {
  id             String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String  @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId    String  @map("workspace_id") @db.Uuid
  surveyId       String  @map("survey_id") @db.Uuid
  formFieldKey   String  @map("form_field_key") @db.VarChar(80)
  questionKey    String  @map("question_key") @db.VarChar(80)
  questionType   String  @map("question_type") @db.VarChar(24)
  promptText     String  @map("prompt_text") @db.Text
  optionsJson    Json    @default("[]") @map("options_jsonb") @db.JsonB
  rubricMetaJson Json    @default("{}") @map("rubric_meta_jsonb") @db.JsonB
  pointsPossible Decimal @default(0) @map("points_possible") @db.Decimal(7, 2)
  sortOrder      Int     @default(0) @map("sort_order")

  survey  Survey   @relation(fields: [tenantId, surveyId], references: [tenantId, id], onDelete: Cascade)
  quizKey QuizKey?

  @@unique([tenantId, id])
  @@unique([surveyId, questionKey])
  @@map("survey_questions")
}

model SurveyResponse {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId          String   @map("workspace_id") @db.Uuid
  surveyId             String   @map("survey_id") @db.Uuid
  submissionId         String   @map("submission_id") @db.Uuid
  eventSessionId       String?  @map("event_session_id") @db.Uuid
  ticketTypeId         String?  @map("ticket_type_id") @db.Uuid
  contactId            String?  @map("contact_id") @db.Uuid
  npsScore             Int?     @map("nps_score") @db.SmallInt
  npsBucket            String?  @map("nps_bucket") @db.VarChar(16)
  csatScore            Int?     @map("csat_score") @db.SmallInt
  completedDurationSec Int?     @map("completed_duration_sec")
  submittedAt          DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)

  survey  Survey        @relation(fields: [tenantId, surveyId], references: [tenantId, id], onDelete: Cascade)
  session EventSession? @relation(fields: [tenantId, eventSessionId], references: [tenantId, id], onDelete: SetNull)

  @@unique([surveyId, submissionId])
  @@index([tenantId, surveyId, npsBucket, submittedAt(sort: Desc)])
  @@map("survey_responses")
}

model Poll {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId      String    @map("workspace_id") @db.Uuid
  eventId          String    @map("event_id") @db.Uuid
  sessionId        String?   @map("session_id") @db.Uuid
  question         String    @db.VarChar(400)
  optionsJson      Json      @default("[]") @map("options_jsonb") @db.JsonB
  status           String    @default("DRAFT") @db.VarChar(16)
  allowMultiSelect Boolean   @default(false) @map("allow_multi_select")
  maxSelections    Int       @default(1) @map("max_selections") @db.SmallInt
  showResultsLive  Boolean   @default(true) @map("show_results_live")
  openedAt         DateTime? @map("opened_at") @db.Timestamptz(3)
  closedAt         DateTime? @map("closed_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event   Event         @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  session EventSession? @relation(fields: [tenantId, sessionId], references: [tenantId, id], onDelete: SetNull)
  votes   PollVote[]

  @@unique([tenantId, id])
  @@index([tenantId, eventId, status])
  @@map("polls")
}

model PollVote {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId    String   @map("workspace_id") @db.Uuid
  pollId         String   @map("poll_id") @db.Uuid
  voterTokenHash String   @map("voter_token_hash") @db.Text
  optionId       String   @map("option_id") @db.VarChar(64)
  votedAt        DateTime @default(now()) @map("voted_at") @db.Timestamptz(3)

  poll Poll @relation(fields: [tenantId, pollId], references: [tenantId, id], onDelete: Cascade)

  @@unique([pollId, voterTokenHash, optionId])
  @@index([tenantId, pollId, optionId])
  @@map("poll_votes")
}

model QuizConfig {
  id                     String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId            String   @map("workspace_id") @db.Uuid
  surveyId               String   @unique @map("survey_id") @db.Uuid
  timeLimitSeconds       Int?     @map("time_limit_seconds")
  maxAttempts            Int      @default(1) @map("max_attempts") @db.SmallInt
  passThresholdPct       Decimal  @default(70.00) @map("pass_threshold_pct") @db.Decimal(5, 2)
  allowPartialCredit     Boolean  @default(true) @map("allow_partial_credit")
  shuffleOptions         Boolean  @default(false) @map("shuffle_options")
  showFeedbackMode       String   @default("IMMEDIATE") @map("show_feedback_mode") @db.VarChar(20)
  issueCertificateOnPass Boolean  @default(false) @map("issue_certificate_on_pass")
  updatedAt              DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  survey Survey @relation(fields: [tenantId, surveyId], references: [tenantId, id], onDelete: Cascade)

  @@map("quiz_configs")
}

model QuizKey {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String   @map("workspace_id") @db.Uuid
  surveyId              String   @map("survey_id") @db.Uuid
  questionId            String   @unique @map("question_id") @db.Uuid
  correctAnswerJson     Json     @map("correct_answer_jsonb") @db.JsonB
  scoringRubricJson     Json     @default("{}") @map("scoring_rubric_jsonb") @db.JsonB
  negativeMarkingPoints Decimal  @default(0) @map("negative_marking_points") @db.Decimal(5, 2)
  explanationText       String?  @map("explanation_text") @db.Text
  updatedAt             DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  survey   Survey         @relation(fields: [tenantId, surveyId], references: [tenantId, id], onDelete: Cascade)
  question SurveyQuestion @relation(fields: [tenantId, questionId], references: [tenantId, id], onDelete: Cascade)

  @@map("quiz_keys")
}

model QuizAttempt {
  id                   String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId          String    @map("workspace_id") @db.Uuid
  surveyId             String    @map("survey_id") @db.Uuid
  participantKey       String    @map("participant_key") @db.VarChar(128)
  attemptNumber        Int       @default(1) @map("attempt_number") @db.SmallInt
  userId               String?   @map("user_id") @db.Uuid
  contactId            String?   @map("contact_id") @db.Uuid
  submissionId         String?   @map("submission_id") @db.Uuid
  status               String    @default("IN_PROGRESS") @db.VarChar(20)
  startedAt            DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  deadlineAt           DateTime? @map("deadline_at") @db.Timestamptz(3)
  submittedAt          DateTime? @map("submitted_at") @db.Timestamptz(3)
  scoreEarned          Decimal?  @map("score_earned") @db.Decimal(8, 2)
  scorePossible        Decimal?  @map("score_possible") @db.Decimal(8, 2)
  percentage           Decimal?  @db.Decimal(7, 4)
  isPassed             Boolean   @default(false) @map("is_passed")
  gradingBreakdownJson Json      @default("{}") @map("grading_breakdown_jsonb") @db.JsonB

  survey Survey @relation(fields: [tenantId, surveyId], references: [tenantId, id], onDelete: Cascade)

  @@unique([surveyId, participantKey, attemptNumber])
  @@index([tenantId, surveyId, status])
  @@map("quiz_attempts")
}
```

### 2.6 `06_ticketing.prisma` (`10` models)

```prisma
model TicketType {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  eventId               String    @map("event_id") @db.Uuid
  code                  String    @db.VarChar(48)
  name                  String    @db.VarChar(140)
  description           String?   @db.Text
  priceMinor            BigInt    @default(0) @map("price_minor")
  currencyCode          String    @default("USD") @map("currency_code") @db.Char(3)
  isFree                Boolean   @default(false) @map("is_free")
  capacity              Int
  soldQty               Int       @default(0) @map("sold_qty") // [SQL-CHK] sold+held <= capacity
  heldQty               Int       @default(0) @map("held_qty")
  minPerOrder           Int       @default(1) @map("min_per_order") @db.SmallInt
  maxPerOrder           Int       @default(10) @map("max_per_order") @db.SmallInt
  salesStartAt          DateTime? @map("sales_start_at") @db.Timestamptz(3)
  salesEndAt            DateTime? @map("sales_end_at") @db.Timestamptz(3)
  visibility            String    @default("PUBLIC") @db.VarChar(16)
  allowedSessionIds     String[]  @default([]) @map("allowed_session_ids") @db.Uuid
  earlyBirdRulesJson    Json      @default("[]") @map("early_bird_rules_jsonb") @db.JsonB
  groupDiscountRulesJson Json     @default("[]") @map("group_discount_rules_jsonb") @db.JsonB
  isActive              Boolean   @default(true) @map("is_active")
  sortOrder             Int       @default(0) @map("sort_order")
  lockVersion           Int       @default(1) @map("lock_version")
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event           Event           @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)
  inventoryHolds  InventoryHold[]
  orderItems      OrderItem[]
  waitlistEntries WaitlistEntry[]
  issuedTickets   IssuedTicket[]

  @@unique([tenantId, id])
  @@unique([eventId, code])
  @@index([tenantId, eventId, isActive, sortOrder])
  @@map("ticket_types")
}

model PromoCode {
  id                      String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId             String    @map("workspace_id") @db.Uuid
  eventId                 String?   @map("event_id") @db.Uuid
  code                    Unsupported("citext")
  discountType            String    @map("discount_type") @db.VarChar(16)
  discountValue           BigInt    @map("discount_value")
  currencyCode            String?   @map("currency_code") @db.Char(3)
  maxRedemptions          Int?      @map("max_redemptions")
  usedCount               Int       @default(0) @map("used_count")
  perBuyerLimit           Int       @default(1) @map("per_buyer_limit") @db.SmallInt
  applicableTicketTypeIds String[]  @default([]) @map("applicable_ticket_type_ids") @db.Uuid
  startsAt                DateTime? @map("starts_at") @db.Timestamptz(3)
  endsAt                  DateTime? @map("ends_at") @db.Timestamptz(3)
  isActive                Boolean   @default(true) @map("is_active")
  createdAt               DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt               DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event       Event?                @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  regSessions RegistrationSession[]
  orders      Order[]

  // [SQL-FUNC-UQ] (tenant_id, COALESCE(event_id, ZERO_UUID), code)
  @@unique([tenantId, id])
  @@map("promo_codes")
}

model RegistrationSession {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId         String   @map("workspace_id") @db.Uuid
  eventId             String   @map("event_id") @db.Uuid
  sessionTokenHash    String   @unique @map("session_token_hash") @db.Text
  status              String   @default("SELECTING") @db.VarChar(24)
  buyerEmail          Unsupported("citext")? @map("buyer_email")
  promoCodeId         String?  @map("promo_code_id") @db.Uuid
  draftAttendeesJson  Json     @default("[]") @map("draft_attendees_jsonb") @db.JsonB
  expiresAt           DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt           DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt           DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event     Event           @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  promoCode PromoCode?      @relation(fields: [tenantId, promoCodeId], references: [tenantId, id], onDelete: SetNull)
  holds     InventoryHold[]
  orders    Order[]

  @@unique([tenantId, id])
  @@map("registration_sessions")
}

model InventoryHold {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  registrationSessionId String    @map("registration_session_id") @db.Uuid
  ticketTypeId          String    @map("ticket_type_id") @db.Uuid
  orderId               String?   @map("order_id") @db.Uuid
  quantity              Int
  status                String    @default("ACTIVE") @db.VarChar(16)
  expiresAt             DateTime  @map("expires_at") @db.Timestamptz(3)
  releasedAt            DateTime? @map("released_at") @db.Timestamptz(3)
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  session    RegistrationSession @relation(fields: [tenantId, registrationSessionId], references: [tenantId, id], onDelete: Cascade)
  ticketType TicketType          @relation(fields: [tenantId, ticketTypeId], references: [tenantId, id], onDelete: Restrict)
  order      Order?              @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: SetNull)

  // [SQL-PART-IDX] (expires_at) WHERE status = 'ACTIVE'
  @@index([tenantId, ticketTypeId, status])
  @@map("inventory_holds")
}

model Order {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  eventId               String    @map("event_id") @db.Uuid
  registrationSessionId String?   @map("registration_session_id") @db.Uuid
  buyerContactId        String?   @map("buyer_contact_id") @db.Uuid
  promoCodeId           String?   @map("promo_code_id") @db.Uuid
  submissionId          String?   @map("submission_id") @db.Uuid
  orderNumber           String    @map("order_number") @db.VarChar(48)
  idempotencyKey        String?   @map("idempotency_key") @db.VarChar(128)
  status                String    @default("PENDING_PAYMENT") @db.VarChar(24)
  subtotalMinor         BigInt    @default(0) @map("subtotal_minor")
  discountMinor         BigInt    @default(0) @map("discount_minor")
  taxMinor              BigInt    @default(0) @map("tax_minor")
  totalMinor            BigInt    @default(0) @map("total_minor") // [SQL-CHK]
  refundedMinor         BigInt    @default(0) @map("refunded_minor")
  currencyCode          String    @default("USD") @map("currency_code") @db.Char(3)
  buyerName             String    @map("buyer_name") @db.VarChar(160)
  buyerEmail            Unsupported("citext") @map("buyer_email")
  billingAddressJson    Json      @default("{}") @map("billing_address_jsonb") @db.JsonB
  confirmedAt           DateTime? @map("confirmed_at") @db.Timestamptz(3)
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event               Event                @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)
  registrationSession RegistrationSession? @relation(fields: [tenantId, registrationSessionId], references: [tenantId, id], onDelete: SetNull)
  buyerContact        CrmContact?          @relation(fields: [tenantId, buyerContactId], references: [tenantId, id], onDelete: SetNull)
  promoCode           PromoCode?           @relation(fields: [tenantId, promoCodeId], references: [tenantId, id], onDelete: SetNull)
  items               OrderItem[]
  holds               InventoryHold[]
  issuedTickets       IssuedTicket[]
  cancellations       TicketCancellation[]
  attendees           EventAttendee[]
  paymentIntents      PaymentIntent[]
  paymentTransactions PaymentTransaction[]
  refunds             Refund[]
  invoices            Invoice[]
  taxRecords          TaxRecord[]

  // [SQL-PART-UQ] (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL
  @@unique([tenantId, id])
  @@unique([tenantId, orderNumber])
  @@index([tenantId, eventId, status, createdAt(sort: Desc)])
  @@map("orders")
}

model OrderItem {
  id                  String @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId         String @map("workspace_id") @db.Uuid
  orderId             String @map("order_id") @db.Uuid
  ticketTypeId        String @map("ticket_type_id") @db.Uuid
  descriptionSnapshot String @map("description_snapshot") @db.VarChar(200)
  quantity            Int
  unitPriceMinor      BigInt @map("unit_price_minor")
  discountMinor       BigInt @default(0) @map("discount_minor")
  taxMinor            BigInt @default(0) @map("tax_minor")
  taxRateBps          Int    @default(0) @map("tax_rate_bps")
  lineTotalMinor      BigInt @map("line_total_minor")
  currencyCode        String @default("USD") @map("currency_code") @db.Char(3)

  order         Order          @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  ticketType    TicketType     @relation(fields: [tenantId, ticketTypeId], references: [tenantId, id], onDelete: Restrict)
  issuedTickets IssuedTicket[]

  @@unique([tenantId, id])
  @@index([tenantId, orderId])
  @@map("order_items")
}

model WaitlistEntry {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId       String    @map("workspace_id") @db.Uuid
  eventId           String    @map("event_id") @db.Uuid
  ticketTypeId      String    @map("ticket_type_id") @db.Uuid
  positionSeq       BigInt    @map("position_seq")
  emailNormalized   Unsupported("citext") @map("email_normalized")
  fullName          String    @map("full_name") @db.VarChar(160)
  quantityRequested Int       @default(1) @map("quantity_requested") @db.SmallInt
  status            String    @default("WAITING") @db.VarChar(16)
  offerTokenHash    String?   @map("offer_token_hash") @db.Text
  offerExpiresAt    DateTime? @map("offer_expires_at") @db.Timestamptz(3)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt         DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event      Event      @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  ticketType TicketType @relation(fields: [tenantId, ticketTypeId], references: [tenantId, id], onDelete: Cascade)

  // [SQL-PART-UQ] (ticket_type_id, email_normalized) WHERE status IN ('WAITING','OFFERED')
  @@index([tenantId, ticketTypeId, status, positionSeq])
  @@map("waitlist_entries")
}

model IssuedTicket {
  id           String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId     String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId  String    @map("workspace_id") @db.Uuid
  eventId      String    @map("event_id") @db.Uuid
  orderId      String    @map("order_id") @db.Uuid
  orderItemId  String    @map("order_item_id") @db.Uuid
  ticketTypeId String    @map("ticket_type_id") @db.Uuid
  attendeeId   String?   @map("attendee_id") @db.Uuid
  ticketNumber String    @map("ticket_number") @db.VarChar(48)
  qrTokenHash  String    @unique @map("qr_token_hash") @db.Text
  tokenVersion Int       @default(1) @map("token_version")
  status       String    @default("VALID") @db.VarChar(16)
  holderName   String    @map("holder_name") @db.VarChar(160)
  holderEmail  Unsupported("citext") @map("holder_email")
  checkedInAt  DateTime? @map("checked_in_at") @db.Timestamptz(3)
  issuedAt     DateTime  @default(now()) @map("issued_at") @db.Timestamptz(3)
  updatedAt    DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event          Event                  @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)
  order          Order                  @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  orderItem      OrderItem              @relation(fields: [tenantId, orderItemId], references: [tenantId, id], onDelete: Restrict)
  ticketType     TicketType             @relation(fields: [tenantId, ticketTypeId], references: [tenantId, id], onDelete: Restrict)
  attendee       EventAttendee?         @relation("TicketHolderAttendee", fields: [tenantId, attendeeId], references: [tenantId, id], onDelete: SetNull)
  linkedAttendee EventAttendee[]        @relation("AttendeeIssuedTicket")
  transfers      TicketTransfer[]
  cancellation   TicketCancellation?
  sessionLogs    SessionAttendanceLog[]
  conflicts      CheckinConflict[]

  // [SQL-COVER-IDX] (tenant_id, qr_token_hash) INCLUDE (id, event_id, status, token_version, ticket_type_id, attendee_id)
  @@unique([tenantId, id])
  @@unique([tenantId, ticketNumber])
  @@index([tenantId, eventId, status])
  @@map("issued_tickets")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model TicketTransfer {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid
  workspaceId          String   @map("workspace_id") @db.Uuid
  issuedTicketId       String   @map("issued_ticket_id") @db.Uuid
  fromEmail            Unsupported("citext") @map("from_email")
  toEmail              Unsupported("citext") @map("to_email")
  previousTokenVersion Int      @map("previous_token_version")
  newTokenVersion      Int      @map("new_token_version")
  initiatedByActor     String   @map("initiated_by_actor") @db.VarChar(64)
  transferredAt        DateTime @default(now()) @map("transferred_at") @db.Timestamptz(3)

  issuedTicket IssuedTicket @relation(fields: [tenantId, issuedTicketId], references: [tenantId, id], onDelete: Restrict)

  @@index([tenantId, issuedTicketId, transferredAt(sort: Desc)])
  @@map("ticket_transfers")
}

model TicketCancellation {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId        String   @map("workspace_id") @db.Uuid
  issuedTicketId     String   @unique @map("issued_ticket_id") @db.Uuid
  orderId            String   @map("order_id") @db.Uuid
  refundId           String?  @map("refund_id") @db.Uuid
  reason             String?  @db.VarChar(512)
  policySnapshotJson Json     @default("{}") @map("policy_snapshot_jsonb") @db.JsonB
  cancelledByActor   String   @map("cancelled_by_actor") @db.VarChar(64)
  cancelledAt        DateTime @default(now()) @map("cancelled_at") @db.Timestamptz(3)

  issuedTicket IssuedTicket @relation(fields: [tenantId, issuedTicketId], references: [tenantId, id], onDelete: Restrict)
  order        Order        @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  refund       Refund?      @relation(fields: [tenantId, refundId], references: [tenantId, id], onDelete: SetNull)

  @@map("ticket_cancellations")
}
```

### 2.7 `07_attendees.prisma` (`11` models)

```prisma
model EventAttendee {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId        String   @map("workspace_id") @db.Uuid
  eventId            String   @map("event_id") @db.Uuid
  contactId          String?  @map("contact_id") @db.Uuid
  orderId            String?  @map("order_id") @db.Uuid
  issuedTicketId     String?  @map("issued_ticket_id") @db.Uuid
  emailNormalized    Unsupported("citext") @map("email_normalized")
  firstName          String   @map("first_name") @db.VarChar(100)
  lastName           String   @default("") @map("last_name") @db.VarChar(100)
  company            String?  @db.VarChar(160)
  jobTitle           String?  @map("job_title") @db.VarChar(140)
  phoneE164          String?  @map("phone_e164") @db.VarChar(24)
  tags               String[] @default([])
  customFieldsJson   Json     @default("{}") @map("custom_fields_jsonb") @db.JsonB
  checkinStatus      String   @default("NOT_CHECKED_IN") @map("checkin_status") @db.VarChar(20)
  isVip              Boolean  @default(false) @map("is_vip")
  dietaryNotes       String?  @map("dietary_notes") @db.VarChar(255)
  accessibilityNeeds String?  @map("accessibility_needs") @db.VarChar(255)
  searchTsv          Unsupported("tsvector")? @map("search_tsv")
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event          Event                  @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)
  contact        CrmContact?            @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: SetNull)
  order          Order?                 @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: SetNull)
  issuedTicket   IssuedTicket?          @relation("AttendeeIssuedTicket", fields: [tenantId, issuedTicketId], references: [tenantId, id], onDelete: SetNull)
  holderTickets  IssuedTicket[]         @relation("TicketHolderAttendee")
  groupMembers   AttendeeGroupMember[]
  attendanceLogs SessionAttendanceLog[]
  bookmarks      AttendeeBookmark[]

  // [SQL-PART-UQ] (event_id, email_normalized, issued_ticket_id) WHERE issued_ticket_id IS NOT NULL
  @@unique([tenantId, id])
  @@index([tenantId, eventId, checkinStatus])
  @@map("event_attendees")
}

model AttendeeGroup {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId   String   @map("workspace_id") @db.Uuid
  eventId       String   @map("event_id") @db.Uuid
  slug          Unsupported("citext")
  name          String   @db.VarChar(120)
  groupType     String   @default("STATIC") @map("group_type") @db.VarChar(16)
  filterAstJson Json?    @map("filter_ast_jsonb") @db.JsonB
  createdAt     DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event   Event                 @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  members AttendeeGroupMember[]

  @@unique([tenantId, id])
  @@unique([eventId, slug])
  @@map("attendee_groups")
}

model AttendeeGroupMember {
  groupId     String   @map("group_id") @db.Uuid
  attendeeId  String   @map("attendee_id") @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String   @map("workspace_id") @db.Uuid
  addedAt     DateTime @default(now()) @map("added_at") @db.Timestamptz(3)

  group    AttendeeGroup @relation(fields: [tenantId, groupId], references: [tenantId, id], onDelete: Cascade)
  attendee EventAttendee @relation(fields: [tenantId, attendeeId], references: [tenantId, id], onDelete: Cascade)

  @@id([groupId, attendeeId])
  @@map("attendee_group_members")
}

model BadgeTemplate {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String   @map("workspace_id") @db.Uuid
  eventId     String   @map("event_id") @db.Uuid
  name        String   @db.VarChar(120)
  widthMm     Decimal  @default(101.60) @map("width_mm") @db.Decimal(7, 2)
  heightMm    Decimal  @default(152.40) @map("height_mm") @db.Decimal(7, 2)
  orientation String   @default("PORTRAIT") @db.VarChar(16)
  layoutJson  Json     @default("{}") @map("layout_jsonb") @db.JsonB
  isDefault   Boolean  @default(false) @map("is_default")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt   DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event Event @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)

  // [SQL-PART-UQ] (event_id) WHERE is_default = true
  @@map("badge_templates")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model CheckinLog {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid
  workspaceId     String   @map("workspace_id") @db.Uuid
  eventId         String   @map("event_id") @db.Uuid
  issuedTicketId  String?  @map("issued_ticket_id") @db.Uuid
  staffUserId     String?  @map("staff_user_id") @db.Uuid
  deviceSessionId String?  @map("device_session_id") @db.Uuid
  clientScanId    String   @map("client_scan_id") @db.Uuid
  action          String   @db.VarChar(24)
  gateName        String?  @map("gate_name") @db.VarChar(80)
  scanMode        String   @default("ONLINE") @map("scan_mode") @db.VarChar(16)
  reason          String?  @db.VarChar(255)
  scannedAt       DateTime @map("scanned_at") @db.Timestamptz(3)
  syncedAt        DateTime @default(now()) @map("synced_at") @db.Timestamptz(3)

  event         Event                 @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Restrict)
  deviceSession CheckinDeviceSession? @relation(fields: [tenantId, deviceSessionId], references: [tenantId, id], onDelete: SetNull)

  @@unique([tenantId, clientScanId])
  @@index([tenantId, eventId, scannedAt(sort: Desc)])
  @@map("checkin_logs")
}

model SessionAttendanceLog {
  id                      String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId             String   @map("workspace_id") @db.Uuid
  eventId                 String   @map("event_id") @db.Uuid
  sessionId               String   @map("session_id") @db.Uuid
  attendeeId              String   @map("attendee_id") @db.Uuid
  issuedTicketId          String?  @map("issued_ticket_id") @db.Uuid
  clientScanId            String   @map("client_scan_id") @db.Uuid
  direction               String   @default("IN") @db.VarChar(8)
  verifiedDurationMinutes Int?     @map("verified_duration_minutes")
  scannedAt               DateTime @default(now()) @map("scanned_at") @db.Timestamptz(3)

  session      EventSession  @relation(fields: [tenantId, sessionId], references: [tenantId, id], onDelete: Restrict)
  attendee     EventAttendee @relation(fields: [tenantId, attendeeId], references: [tenantId, id], onDelete: Restrict)
  issuedTicket IssuedTicket? @relation(fields: [tenantId, issuedTicketId], references: [tenantId, id], onDelete: SetNull)

  @@unique([sessionId, attendeeId, clientScanId])
  @@map("session_attendance_logs")
}

model CheckinDeviceSession {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String    @map("workspace_id") @db.Uuid
  eventId         String    @map("event_id") @db.Uuid
  staffUserId     String    @map("staff_user_id") @db.Uuid
  deviceTokenHash String    @unique @map("device_token_hash") @db.Text
  deviceLabel     String    @map("device_label") @db.VarChar(120)
  lastSyncCursor  String?   @map("last_sync_cursor") @db.VarChar(128)
  lastSeenAt      DateTime? @map("last_seen_at") @db.Timestamptz(3)
  revokedAt       DateTime? @map("revoked_at") @db.Timestamptz(3)
  expiresAt       DateTime  @map("expires_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  event       Event              @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  syncBatches CheckinSyncBatch[]
  checkinLogs CheckinLog[]

  @@unique([tenantId, id])
  @@map("checkin_device_sessions")
}

model CheckinSyncBatch {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId         String   @map("workspace_id") @db.Uuid
  eventId             String   @map("event_id") @db.Uuid
  deviceSessionId     String   @map("device_session_id") @db.Uuid
  batchIdempotencyKey String   @map("batch_idempotency_key") @db.VarChar(128)
  scanCount           Int      @default(0) @map("scan_count")
  acceptedCount       Int      @default(0) @map("accepted_count")
  conflictCount       Int      @default(0) @map("conflict_count")
  syncedAt            DateTime @default(now()) @map("synced_at") @db.Timestamptz(3)

  deviceSession CheckinDeviceSession @relation(fields: [tenantId, deviceSessionId], references: [tenantId, id], onDelete: Cascade)
  conflicts     CheckinConflict[]

  @@unique([tenantId, id])
  @@unique([deviceSessionId, batchIdempotencyKey])
  @@map("checkin_sync_batches")
}

model CheckinConflict {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId      String    @map("workspace_id") @db.Uuid
  eventId          String    @map("event_id") @db.Uuid
  issuedTicketId   String    @map("issued_ticket_id") @db.Uuid
  syncBatchId      String    @map("sync_batch_id") @db.Uuid
  conflictType     String    @map("conflict_type") @db.VarChar(32)
  detailsJson      Json      @default("{}") @map("details_jsonb") @db.JsonB
  resolutionStatus String    @default("OPEN") @map("resolution_status") @db.VarChar(16)
  resolvedByUserId String?   @map("resolved_by_user_id") @db.Uuid
  resolvedAt       DateTime? @map("resolved_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  issuedTicket IssuedTicket     @relation(fields: [tenantId, issuedTicketId], references: [tenantId, id], onDelete: Cascade)
  syncBatch    CheckinSyncBatch @relation(fields: [tenantId, syncBatchId], references: [tenantId, id], onDelete: Cascade)

  @@map("checkin_conflicts")
}

model PushSubscription {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  userId               String?  @map("user_id") @db.Uuid
  contactId            String?  @map("contact_id") @db.Uuid
  endpointHash         String   @unique @map("endpoint_hash") @db.Text
  endpointUrl          String   @map("endpoint_url") @db.Text
  p256dhKey            String   @map("p256dh_key") @db.Text
  authSecretCiphertext Bytes    @map("auth_secret_ciphertext")
  kmsKeyId             String   @map("kms_key_id") @db.VarChar(255)
  isActive             Boolean  @default(true) @map("is_active")
  createdAt            DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  contact CrmContact? @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: Cascade)

  @@map("push_subscriptions")
}

model AttendeeBookmark {
  eventId     String   @map("event_id") @db.Uuid
  attendeeId  String   @map("attendee_id") @db.Uuid
  sessionId   String   @map("session_id") @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId String   @map("workspace_id") @db.Uuid
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  attendee EventAttendee @relation(fields: [tenantId, attendeeId], references: [tenantId, id], onDelete: Cascade)
  session  EventSession  @relation(fields: [tenantId, sessionId], references: [tenantId, id], onDelete: Cascade)

  @@id([eventId, attendeeId, sessionId])
  @@map("attendee_bookmarks")
}
```

### 2.8 `08_websites.prisma` (`4` models)

```prisma
model SiteTheme {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  workspaceId         String?  @map("workspace_id") @db.Uuid
  slug                Unsupported("citext")
  name                String   @db.VarChar(120)
  paletteJson         Json     @default("{}") @map("palette_jsonb") @db.JsonB
  fontsJson           Json     @default("{}") @map("fonts_jsonb") @db.JsonB
  spacingJson         Json     @default("{}") @map("spacing_jsonb") @db.JsonB
  isWhiteLabelEnabled Boolean  @default(false) @map("is_white_label_enabled")
  createdAt           DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt           DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  sites EventSite[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), slug)
  @@map("site_themes")
}

model EventSite {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  eventId               String?   @map("event_id") @db.Uuid
  themeId               String?   @map("theme_id") @db.Uuid
  customDomainId        String?   @map("custom_domain_id") @db.Uuid
  slug                  Unsupported("citext")
  title                 String    @db.VarChar(160)
  status                String    @default("DRAFT") @db.VarChar(16)
  seoMetaJson           Json      @default("{}") @map("seo_meta_jsonb") @db.JsonB
  headerFooterJson      Json      @default("{}") @map("header_footer_jsonb") @db.JsonB
  hidePlatformBadge     Boolean   @default(false) @map("hide_platform_badge")
  publishedSnapshotJson Json?     @map("published_snapshot_jsonb") @db.JsonB
  publishedAt           DateTime? @map("published_at") @db.Timestamptz(3)
  lockVersion           Int       @default(1) @map("lock_version")
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt             DateTime? @map("deleted_at") @db.Timestamptz(3)

  event         Event?             @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  theme         SiteTheme?         @relation(fields: [themeId], references: [id], onDelete: SetNull)
  customDomain  TenantDomain?      @relation(fields: [tenantId, customDomainId], references: [tenantId, id], onDelete: SetNull)
  pages         SitePage[]
  previewTokens SitePreviewToken[]

  // [SQL-PART-UQ] (tenant_id, slug) WHERE deleted_at IS NULL
  @@unique([tenantId, id])
  @@unique([tenantId, eventId])
  @@map("event_sites")
}

model SitePage {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  siteId          String   @map("site_id") @db.Uuid
  path            String   @default("/") @db.VarChar(160)
  title           String   @db.VarChar(160)
  blocksJson      Json     @default("[]") @map("blocks_jsonb") @db.JsonB
  seoOverrideJson Json     @default("{}") @map("seo_override_jsonb") @db.JsonB
  isHome          Boolean  @default(false) @map("is_home")
  sortOrder       Int      @default(0) @map("sort_order")
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  site EventSite @relation(fields: [tenantId, siteId], references: [tenantId, id], onDelete: Cascade)

  // [SQL-PART-UQ] (site_id) WHERE is_home = true
  @@unique([siteId, path])
  @@map("site_pages")
}

model SitePreviewToken {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  siteId          String   @map("site_id") @db.Uuid
  tokenHash       String   @unique @map("token_hash") @db.Text
  createdByUserId String?  @map("created_by_user_id") @db.Uuid
  expiresAt       DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  site EventSite @relation(fields: [tenantId, siteId], references: [tenantId, id], onDelete: Cascade)

  @@index([expiresAt])
  @@map("site_preview_tokens")
}
```

### 2.9 `09_workflows.prisma` (`12` models)

```prisma
model Workflow {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String    @map("workspace_id") @db.Uuid
  activeVersionId String?   @map("active_version_id") @db.Uuid
  slug            Unsupported("citext")
  name            String    @db.VarChar(160)
  description     String?   @db.Text
  status          String    @default("DRAFT") @db.VarChar(16)
  draftDagJson    Json      @default("{}") @map("draft_dag_jsonb") @db.JsonB
  lockVersion     Int       @default(1) @map("lock_version")
  createdByUserId String?   @map("created_by_user_id") @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt       DateTime? @map("deleted_at") @db.Timestamptz(3)

  workspace       Workspace         @relation(fields: [tenantId, workspaceId], references: [tenantId, id], onDelete: Restrict)
  activeVersion   WorkflowVersion?  @relation("WfActiveVersion", fields: [tenantId, activeVersionId], references: [tenantId, id], onDelete: SetNull)
  versions        WorkflowVersion[] @relation("WfAllVersions")
  triggers        WorkflowTrigger[]
  runs            WorkflowRun[]
  inboundWebhooks InboundWebhook[]

  // [SQL-PART-UQ] (tenant_id, workspace_id, slug) WHERE deleted_at IS NULL
  @@unique([tenantId, id])
  @@index([tenantId, workspaceId, status])
  @@map("workflows")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model WorkflowVersion {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String   @map("tenant_id") @db.Uuid
  workspaceId       String   @map("workspace_id") @db.Uuid
  workflowId        String   @map("workflow_id") @db.Uuid
  versionNumber     Int      @map("version_number")
  dagJson           Json     @map("dag_jsonb") @db.JsonB
  dagHash           String   @map("dag_hash") @db.Char(64)
  publishedByUserId String?  @map("published_by_user_id") @db.Uuid
  publishedAt       DateTime @default(now()) @map("published_at") @db.Timestamptz(3)

  workflow          Workflow            @relation("WfAllVersions", fields: [tenantId, workflowId], references: [tenantId, id], onDelete: Restrict)
  activeForWorkflow Workflow[]          @relation("WfActiveVersion")
  triggers          WorkflowTrigger[]
  actions           WorkflowAction[]
  conditions        WorkflowCondition[]
  runs              WorkflowRun[]

  @@unique([tenantId, id])
  @@unique([workflowId, versionNumber])
  @@map("workflow_versions")
}

model WorkflowTrigger {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId          String   @map("workspace_id") @db.Uuid
  workflowId           String   @map("workflow_id") @db.Uuid
  workflowVersionId    String   @map("workflow_version_id") @db.Uuid
  triggerType          String   @map("trigger_type") @db.VarChar(24)
  eventType            String?  @map("event_type") @db.VarChar(80)
  filterAstJson        Json     @default("{}") @map("filter_ast_jsonb") @db.JsonB
  cronExpr             String?  @map("cron_expr") @db.VarChar(64)
  timezone             String   @default("UTC") @db.VarChar(64)
  webhookPathTokenHash String?  @map("webhook_path_token_hash") @db.Text
  isActive             Boolean  @default(true) @map("is_active")
  createdAt            DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  workflow        Workflow        @relation(fields: [tenantId, workflowId], references: [tenantId, id], onDelete: Cascade)
  workflowVersion WorkflowVersion @relation(fields: [tenantId, workflowVersionId], references: [tenantId, id], onDelete: Cascade)

  // [SQL-PART-UQ] (webhook_path_token_hash) WHERE webhook_path_token_hash IS NOT NULL
  @@map("workflow_triggers")
}

model WorkflowAction {
  id                  String @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId         String @map("workspace_id") @db.Uuid
  workflowVersionId   String @map("workflow_version_id") @db.Uuid
  nodeKey             String @map("node_key") @db.VarChar(80)
  nodeType            String @map("node_type") @db.VarChar(24)
  label               String @db.VarChar(160)
  configSanitizedJson Json   @default("{}") @map("config_sanitized_jsonb") @db.JsonB

  workflowVersion WorkflowVersion @relation(fields: [tenantId, workflowVersionId], references: [tenantId, id], onDelete: Cascade)

  @@unique([workflowVersionId, nodeKey])
  @@map("workflow_actions")
}

model WorkflowCondition {
  id                 String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String  @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId        String  @map("workspace_id") @db.Uuid
  workflowVersionId  String  @map("workflow_version_id") @db.Uuid
  sourceNodeKey      String  @map("source_node_key") @db.VarChar(80)
  targetNodeKey      String  @map("target_node_key") @db.VarChar(80)
  branchLabel        String? @map("branch_label") @db.VarChar(64)
  expressionAstJson  Json    @default("{}") @map("expression_ast_jsonb") @db.JsonB
  priority           Int     @default(0)

  workflowVersion WorkflowVersion @relation(fields: [tenantId, workflowVersionId], references: [tenantId, id], onDelete: Cascade)

  @@index([tenantId, workflowVersionId, sourceNodeKey, priority])
  @@map("workflow_conditions")
}

model WorkflowRun {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId       String    @map("workspace_id") @db.Uuid
  workflowId        String    @map("workflow_id") @db.Uuid
  workflowVersionId String    @map("workflow_version_id") @db.Uuid
  idempotencyKey    String    @map("idempotency_key") @db.VarChar(128)
  triggerEventId    String?   @map("trigger_event_id") @db.Uuid
  correlationId     String?   @map("correlation_id") @db.VarChar(64)
  hopDepth          Int       @default(0) @map("hop_depth") @db.SmallInt // [SQL-CHK] <= 5
  status            String    @default("QUEUED") @db.VarChar(24)
  contextJson       Json      @default("{}") @map("context_jsonb") @db.JsonB
  errorSummary      String?   @map("error_summary") @db.Text
  startedAt         DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  completedAt       DateTime? @map("completed_at") @db.Timestamptz(3)

  workflow        Workflow           @relation(fields: [tenantId, workflowId], references: [tenantId, id], onDelete: Restrict)
  workflowVersion WorkflowVersion    @relation(fields: [tenantId, workflowVersionId], references: [tenantId, id], onDelete: Restrict)
  jobs            WorkflowJob[]
  dlqEntries      WorkflowDlqEntry[]
  approvalTasks   ApprovalTask[]

  @@unique([tenantId, id])
  @@unique([tenantId, idempotencyKey])
  @@index([tenantId, workflowId, status, startedAt(sort: Desc)])
  @@map("workflow_runs")
}

// [SQL-PART] RANGE (started_at) · [SQL-RLS]
model WorkflowExecutionStep {
  id                 String    @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  startedAt          DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  tenantId           String    @map("tenant_id") @db.Uuid
  workspaceId        String    @map("workspace_id") @db.Uuid
  workflowRunId      String    @map("workflow_run_id") @db.Uuid
  nodeKey            String    @map("node_key") @db.VarChar(80)
  attemptNumber      Int       @default(1) @map("attempt_number") @db.SmallInt
  status             String    @db.VarChar(20)
  inputRedactedJson  Json      @default("{}") @map("input_redacted_jsonb") @db.JsonB
  outputRedactedJson Json      @default("{}") @map("output_redacted_jsonb") @db.JsonB
  errorCode          String?   @map("error_code") @db.VarChar(64)
  durationMs         Int?      @map("duration_ms")
  finishedAt         DateTime? @map("finished_at") @db.Timestamptz(3)

  @@id([id, startedAt])
  @@index([tenantId, workflowRunId, startedAt])
  @@map("workflow_execution_steps")
}

model WorkflowJob {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workflowRunId String?   @map("workflow_run_id") @db.Uuid
  bullmqJobId   String    @unique @map("bullmq_job_id") @db.VarChar(160)
  queueName     String    @map("queue_name") @db.VarChar(64)
  jobType       String    @map("job_type") @db.VarChar(64)
  status        String    @default("SCHEDULED") @db.VarChar(16)
  attempts      Int       @default(0) @db.SmallInt
  maxAttempts   Int       @default(5) @map("max_attempts") @db.SmallInt
  nextRunAt     DateTime? @map("next_run_at") @db.Timestamptz(3)
  lastError     String?   @map("last_error") @db.Text
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  workflowRun WorkflowRun?       @relation(fields: [tenantId, workflowRunId], references: [tenantId, id], onDelete: Cascade)
  dlqEntries  WorkflowDlqEntry[]

  @@unique([tenantId, id])
  @@map("workflow_jobs")
}

model WorkflowDlqEntry {
  id                  String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workflowRunId       String?   @map("workflow_run_id") @db.Uuid
  workflowJobId       String?   @map("workflow_job_id") @db.Uuid
  queueName           String    @map("queue_name") @db.VarChar(64)
  eventType           String    @map("event_type") @db.VarChar(80)
  payloadRedactedJson Json      @default("{}") @map("payload_redacted_jsonb") @db.JsonB
  errorSummary        String    @map("error_summary") @db.Text
  status              String    @default("OPEN") @db.VarChar(16)
  replayedByUserId    String?   @map("replayed_by_user_id") @db.Uuid
  replayedAt          DateTime? @map("replayed_at") @db.Timestamptz(3)
  createdAt           DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  workflowRun WorkflowRun? @relation(fields: [tenantId, workflowRunId], references: [tenantId, id], onDelete: SetNull)
  workflowJob WorkflowJob? @relation(fields: [tenantId, workflowJobId], references: [tenantId, id], onDelete: SetNull)

  @@map("workflow_dlq_entries")
}

model ApprovalTask {
  id                      String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId             String    @map("workspace_id") @db.Uuid
  workflowRunId           String?   @map("workflow_run_id") @db.Uuid
  resourceType            String?   @map("resource_type") @db.VarChar(32)
  resourceId              String?   @map("resource_id") @db.Uuid
  requesterUserId         String?   @map("requester_user_id") @db.Uuid
  title                   String    @db.VarChar(200)
  approvalMode            String    @default("SINGLE") @map("approval_mode") @db.VarChar(16)
  quorumCount             Int?      @map("quorum_count") @db.SmallInt
  blockSelfApproval       Boolean   @default(true) @map("block_self_approval")
  eligiblePrincipalIdsJson Json     @default("[]") @map("eligible_principal_ids_jsonb") @db.JsonB
  payloadSnapshotJson     Json      @default("{}") @map("payload_snapshot_jsonb") @db.JsonB
  status                  String    @default("PENDING") @db.VarChar(20)
  dueAt                   DateTime? @map("due_at") @db.Timestamptz(3)
  resolvedAt              DateTime? @map("resolved_at") @db.Timestamptz(3)
  createdAt               DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt               DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  workflowRun WorkflowRun?       @relation(fields: [tenantId, workflowRunId], references: [tenantId, id], onDelete: Restrict)
  decisions   ApprovalDecision[]

  @@unique([tenantId, id])
  @@map("approval_tasks")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model ApprovalDecision {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String   @map("tenant_id") @db.Uuid
  workspaceId         String   @map("workspace_id") @db.Uuid
  approvalTaskId      String   @map("approval_task_id") @db.Uuid
  voterUserId         String   @map("voter_user_id") @db.Uuid
  delegatedFromUserId String?  @map("delegated_from_user_id") @db.Uuid
  decision            String   @db.VarChar(20)
  comment             String?  @db.Text
  stepUpMfaVerified   Boolean  @default(false) @map("step_up_mfa_verified")
  decidedAt           DateTime @default(now()) @map("decided_at") @db.Timestamptz(3)

  task ApprovalTask @relation(fields: [tenantId, approvalTaskId], references: [tenantId, id], onDelete: Restrict)

  @@unique([approvalTaskId, voterUserId])
  @@map("approval_decisions")
}

model ApprovalDelegation {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  delegatorUserId String   @map("delegator_user_id") @db.Uuid
  delegateUserId  String   @map("delegate_user_id") @db.Uuid // [SQL-CHK] <> delegator
  scopeJson       Json     @default("{}") @map("scope_jsonb") @db.JsonB
  startsAt        DateTime @map("starts_at") @db.Timestamptz(3)
  endsAt          DateTime @map("ends_at") @db.Timestamptz(3)
  isActive        Boolean  @default(true) @map("is_active")
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  @@map("approval_delegations")
}
```

### 2.10 `10_ai.prisma` (`17` models)

```prisma
model AiProviderConfig {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  providerCode      String   @map("provider_code") @db.VarChar(32)
  envName           String   @default("production") @map("env_name") @db.VarChar(24)
  apiKeyCiphertext  Bytes    @map("api_key_ciphertext")
  kmsKeyId          String   @map("kms_key_id") @db.VarChar(255)
  encryptionVersion Int      @default(1) @map("encryption_version") @db.SmallInt
  endpointUrl       String?  @map("endpoint_url") @db.Text
  isZdr             Boolean  @default(false) @map("is_zdr")
  priorityOrder     Int      @default(10) @map("priority_order") @db.SmallInt
  circuitState      String   @default("CLOSED") @map("circuit_state") @db.VarChar(16)
  isEnabled         Boolean  @default(true) @map("is_enabled")
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt         DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  models AiModelConfig[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), provider_code, env_name)
  @@map("ai_provider_configs")
}

model AiModelConfig {
  id                     String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  providerConfigId       String   @map("provider_config_id") @db.Uuid
  tierClass              String   @map("tier_class") @db.VarChar(20)
  modelId                String   @map("model_id") @db.VarChar(120)
  displayName            String   @map("display_name") @db.VarChar(120)
  inputCostPer1mMicrousd BigInt   @default(0) @map("input_cost_per_1m_microusd")
  outputCostPer1mMicrousd BigInt  @default(0) @map("output_cost_per_1m_microusd")
  cachedCostPer1mMicrousd BigInt  @default(0) @map("cached_cost_per_1m_microusd")
  maxOutputTokens        Int      @default(8192) @map("max_output_tokens")
  embeddingDim           Int?     @map("embedding_dim")
  effectiveFrom          DateTime @default(now()) @map("effective_from") @db.Timestamptz(3)
  isActive               Boolean  @default(true) @map("is_active")

  provider   AiProviderConfig      @relation(fields: [providerConfigId], references: [id], onDelete: Restrict)
  assistants AiAssistantDefinition[]
  evalRuns   AiEvalRun[]

  @@unique([tierClass, modelId])
  @@map("ai_model_configs")
}

model AiAssistantDefinition {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  assistantKey         String   @map("assistant_key") @db.VarChar(48)
  name                 String   @db.VarChar(120)
  description          String?  @db.Text
  defaultModelConfigId String   @map("default_model_config_id") @db.Uuid
  allowedToolKeys      String[] @default([]) @map("allowed_tool_keys")
  temperature          Decimal  @default(0.30) @db.Decimal(3, 2)
  isEnabled            Boolean  @default(true) @map("is_enabled")
  createdAt            DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt            DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  defaultModel   AiModelConfig    @relation(fields: [defaultModelConfigId], references: [id], onDelete: Restrict)
  promptVersions AiPromptVersion[]
  conversations  AiConversation[]

  // [SQL-FUNC-UQ] (COALESCE(tenant_id, ZERO_UUID), assistant_key)
  @@map("ai_assistant_definitions")
}

model AiPromptVersion {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String?   @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  assistantId      String    @map("assistant_id") @db.Uuid
  semver           String    @db.VarChar(32)
  stage            String    @default("DRAFT") @db.VarChar(16)
  systemPrompt     String    @map("system_prompt") @db.Text
  inputSchemaJson  Json      @default("{}") @map("input_schema_jsonb") @db.JsonB
  outputSchemaJson Json      @default("{}") @map("output_schema_jsonb") @db.JsonB
  evalPassRate     Decimal?  @map("eval_pass_rate") @db.Decimal(5, 2)
  promotedAt       DateTime? @map("promoted_at") @db.Timestamptz(3)
  createdByUserId  String?   @map("created_by_user_id") @db.Uuid
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  assistant AiAssistantDefinition @relation(fields: [assistantId], references: [id], onDelete: Cascade)
  evalRuns  AiEvalRun[]

  // [SQL-FUNC-UQ] (assistant_id, COALESCE(tenant_id, ZERO_UUID), semver)
  @@map("ai_prompt_versions")
}

model AiTenantConfig {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String   @unique @map("tenant_id") @db.Uuid // [SQL-RLS]
  monthlyBudgetMicrousd BigInt   @default(50000000) @map("monthly_budget_microusd")
  hardStopEnabled       Boolean  @default(true) @map("hard_stop_enabled")
  piiRedactionMode      String   @default("STRICT") @map("pii_redaction_mode") @db.VarChar(16)
  isZdrOnly             Boolean  @default(false) @map("is_zdr_only")
  allowedAssistantKeys  String[] @default([]) @map("allowed_assistant_keys")
  isByokEnabled         Boolean  @default(false) @map("is_byok_enabled")
  updatedAt             DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@map("ai_tenant_configs")
}

model AiKnowledgeBase {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  eventId         String?  @map("event_id") @db.Uuid
  slug            Unsupported("citext")
  name            String   @db.VarChar(160)
  visibilityScope String   @default("INTERNAL") @map("visibility_scope") @db.VarChar(16)
  embeddingModel  String   @default("text-embedding-004") @map("embedding_model") @db.VarChar(120)
  embeddingDim    Int      @default(1536) @map("embedding_dim")
  status          String   @default("ACTIVE") @db.VarChar(16)
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event     Event?         @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: SetNull)
  documents AiKbDocument[]
  chunks    AiKbChunk[]

  @@unique([tenantId, id])
  @@unique([tenantId, workspaceId, slug])
  @@map("ai_knowledge_bases")
}

model AiKbDocument {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  kbId            String   @map("kb_id") @db.Uuid
  sourceFileId    String?  @map("source_file_id") @db.Uuid
  title           String   @db.VarChar(240)
  sourceType      String   @default("UPLOAD") @map("source_type") @db.VarChar(20)
  visibilityScope String   @default("INTERNAL") @map("visibility_scope") @db.VarChar(16)
  checksum        String   @db.Char(64)
  ingestionStatus String   @default("PENDING") @map("ingestion_status") @db.VarChar(16)
  chunkCount      Int      @default(0) @map("chunk_count")
  errorDetail     String?  @map("error_detail") @db.VarChar(512)
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  kb         AiKnowledgeBase @relation(fields: [tenantId, kbId], references: [tenantId, id], onDelete: Cascade)
  sourceFile FileObject?     @relation(fields: [tenantId, sourceFileId], references: [tenantId, id], onDelete: SetNull)
  chunks     AiKbChunk[]

  @@unique([tenantId, id])
  @@index([tenantId, kbId, ingestionStatus])
  @@map("ai_kb_documents")
}

// [SQL-RLS] · [SQL-HNSW] embedding vector_cosine_ops · [SQL-GIN] tsv
model AiKbChunk {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid
  workspaceId     String   @map("workspace_id") @db.Uuid
  kbId            String   @map("kb_id") @db.Uuid
  documentId      String   @map("document_id") @db.Uuid
  chunkIndex      Int      @map("chunk_index")
  contentText     String   @map("content_text") @db.Text
  embedding       Unsupported("vector(1536)")?
  embeddingModel  String   @map("embedding_model") @db.VarChar(120)
  tsv             Unsupported("tsvector")?
  visibilityScope String   @default("INTERNAL") @map("visibility_scope") @db.VarChar(16)
  tokenCount      Int      @default(0) @map("token_count")
  metadataJson    Json     @default("{}") @map("metadata_jsonb") @db.JsonB
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  kb       AiKnowledgeBase @relation(fields: [tenantId, kbId], references: [tenantId, id], onDelete: Cascade)
  document AiKbDocument    @relation(fields: [tenantId, documentId], references: [tenantId, id], onDelete: Cascade)

  @@unique([documentId, chunkIndex])
  @@index([tenantId, kbId, visibilityScope, embeddingModel])
  @@map("ai_kb_chunks")
}

model AiConversation {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId   String    @map("workspace_id") @db.Uuid
  assistantId   String    @map("assistant_id") @db.Uuid
  userId        String?   @map("user_id") @db.Uuid
  eventId       String?   @map("event_id") @db.Uuid
  sessionKind   String    @default("PORTAL") @map("session_kind") @db.VarChar(20)
  title         String?   @db.VarChar(200)
  status        String    @default("OPEN") @db.VarChar(16)
  messageCount  Int       @default(0) @map("message_count")
  lastMessageAt DateTime? @map("last_message_at") @db.Timestamptz(3)
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  assistant   AiAssistantDefinition @relation(fields: [assistantId], references: [id], onDelete: Restrict)
  event       Event?                @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: SetNull)
  messages    AiMessage[]
  escalations AiSupportEscalation[]

  @@unique([tenantId, id])
  @@index([tenantId, userId, lastMessageAt(sort: Desc)])
  @@map("ai_conversations")
}

model AiMessage {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  conversationId  String   @map("conversation_id") @db.Uuid
  role            String   @db.VarChar(16)
  contentRedacted String   @map("content_redacted") @db.Text
  citationsJson   Json     @default("[]") @map("citations_jsonb") @db.JsonB
  toolCallsJson   Json     @default("[]") @map("tool_calls_jsonb") @db.JsonB
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  conversation AiConversation @relation(fields: [tenantId, conversationId], references: [tenantId, id], onDelete: Cascade)

  @@index([tenantId, conversationId, createdAt])
  @@map("ai_messages")
}

// [SQL-PART] RANGE (created_at) · [SQL-IMMUTABLE] · [SQL-RLS]
model AiExecutionLog {
  id                String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  tenantId          String   @map("tenant_id") @db.Uuid
  conversationId    String?  @map("conversation_id") @db.Uuid
  promptVersionId   String?  @map("prompt_version_id") @db.Uuid
  modelConfigId     String?  @map("model_config_id") @db.Uuid
  providerCode      String   @map("provider_code") @db.VarChar(32)
  modelId           String   @map("model_id") @db.VarChar(120)
  failoverFrom      String?  @map("failover_from") @db.VarChar(120)
  ttftMs            Int?     @map("ttft_ms")
  totalMs           Int?     @map("total_ms")
  guardrailStatus   String   @default("PASS") @map("guardrail_status") @db.VarChar(24)
  piiRedactionCount Int      @default(0) @map("pii_redaction_count")
  status            String   @default("SUCCEEDED") @db.VarChar(16)
  errorCode         String?  @map("error_code") @db.VarChar(64)
  correlationId     String?  @map("correlation_id") @db.VarChar(64)

  @@id([id, createdAt])
  @@index([tenantId, createdAt(sort: Desc)])
  @@map("ai_execution_logs")
}

// [SQL-PART] RANGE (created_at) · [SQL-IMMUTABLE] · [SQL-RLS]
model AiUsageLedger {
  id               String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  tenantId         String   @map("tenant_id") @db.Uuid
  workspaceId      String?  @map("workspace_id") @db.Uuid
  assistantId      String?  @map("assistant_id") @db.Uuid
  modelConfigId    String?  @map("model_config_id") @db.Uuid
  promptTokens     Int      @default(0) @map("prompt_tokens")
  completionTokens Int      @default(0) @map("completion_tokens")
  cachedTokens     Int      @default(0) @map("cached_tokens")
  embeddingTokens  Int      @default(0) @map("embedding_tokens")
  costMicrousd     BigInt   @default(0) @map("cost_microusd")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  isByok           Boolean  @default(false) @map("is_byok")
  executionLogId   String?  @map("execution_log_id") @db.Uuid

  @@id([id, createdAt])
  @@index([tenantId, createdAt(sort: Desc)])
  @@map("ai_usage_ledger")
}

model AiEvalRun {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  promptVersionId   String   @map("prompt_version_id") @db.Uuid
  modelConfigId     String   @map("model_config_id") @db.Uuid
  datasetVersion    String   @map("dataset_version") @db.VarChar(64)
  totalCases        Int      @map("total_cases")
  passRate          Decimal  @map("pass_rate") @db.Decimal(5, 2)
  groundednessScore Decimal? @map("groundedness_score") @db.Decimal(5, 2)
  schemaValidRate   Decimal? @map("schema_valid_rate") @db.Decimal(5, 2)
  isPassedGate      Boolean  @default(false) @map("is_passed_gate")
  reportJson        Json     @default("{}") @map("report_jsonb") @db.JsonB
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  promptVersion AiPromptVersion @relation(fields: [promptVersionId], references: [id], onDelete: Cascade)
  modelConfig   AiModelConfig   @relation(fields: [modelConfigId], references: [id], onDelete: Restrict)

  @@map("ai_eval_runs")
}

model AiFormOptimizationReport {
  id                     String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId            String    @map("workspace_id") @db.Uuid
  formId                 String    @map("form_id") @db.Uuid
  baselineConversionRate Decimal?  @map("baseline_conversion_rate") @db.Decimal(5, 2)
  findingsJson           Json      @default("[]") @map("findings_jsonb") @db.JsonB
  appliedAt              DateTime? @map("applied_at") @db.Timestamptz(3)
  createdAt              DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  form Form @relation(fields: [tenantId, formId], references: [tenantId, id], onDelete: Cascade)

  @@map("ai_form_optimization_reports")
}

model AiSupportEscalation {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String    @map("workspace_id") @db.Uuid
  eventId         String    @map("event_id") @db.Uuid
  conversationId  String    @map("conversation_id") @db.Uuid
  reason          String    @db.VarChar(160)
  confidenceScore Decimal?  @map("confidence_score") @db.Decimal(4, 3)
  status          String    @default("OPEN") @db.VarChar(16)
  assignedUserId  String?   @map("assigned_user_id") @db.Uuid
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  resolvedAt      DateTime? @map("resolved_at") @db.Timestamptz(3)

  event        Event          @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)
  conversation AiConversation @relation(fields: [tenantId, conversationId], references: [tenantId, id], onDelete: Cascade)

  @@map("ai_support_escalations")
}

model AiBusinessInsight {
  id                    String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId           String    @map("workspace_id") @db.Uuid
  eventId               String?   @map("event_id") @db.Uuid
  insightType           String    @map("insight_type") @db.VarChar(32)
  severity              String    @default("INFO") @db.VarChar(16)
  title                 String    @db.VarChar(200)
  narrative             String    @db.Text
  evidenceQueryAstJson  Json      @default("{}") @map("evidence_query_ast_jsonb") @db.JsonB
  dismissedAt           DateTime? @map("dismissed_at") @db.Timestamptz(3)
  createdAt             DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  event Event? @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)

  @@map("ai_business_insights")
}

model AiContentDraft {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId     String   @map("workspace_id") @db.Uuid
  eventId         String?  @map("event_id") @db.Uuid
  contentKind     String   @map("content_kind") @db.VarChar(32)
  promptSummary   String?  @map("prompt_summary") @db.VarChar(300)
  draftText       String   @map("draft_text") @db.Text
  status          String   @default("DRAFT") @db.VarChar(16)
  createdByUserId String?  @map("created_by_user_id") @db.Uuid
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  event Event? @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: Cascade)

  @@map("ai_content_drafts")
}
```

### 2.11 `11_payments_billing.prisma` (`22` models)

```prisma
model PaymentAccount {
  id                    String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId              String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  provider              String   @db.VarChar(24)
  externalAccountId     String   @map("external_account_id") @db.VarChar(160)
  onboardingStatus      String   @default("PENDING") @map("onboarding_status") @db.VarChar(24)
  credentialsCiphertext Bytes?   @map("credentials_ciphertext")
  kmsKeyId              String?  @map("kms_key_id") @db.VarChar(255)
  isPayoutsEnabled      Boolean  @default(false) @map("is_payouts_enabled")
  isDefault             Boolean  @default(false) @map("is_default")
  createdAt             DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt             DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  intents        PaymentIntent[]
  reconciliations ReconciliationRun[]

  // [SQL-PART-UQ] (tenant_id, provider) WHERE is_default = true
  @@unique([tenantId, id])
  @@unique([tenantId, provider, externalAccountId])
  @@map("payment_accounts")
}

model PaymentIntent {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  flowScope        String   @default("TENANT_COMMERCE") @map("flow_scope") @db.VarChar(20)
  orderId          String?  @map("order_id") @db.Uuid
  subscriptionId   String?  @map("subscription_id") @db.Uuid
  paymentAccountId String?  @map("payment_account_id") @db.Uuid
  provider         String   @db.VarChar(24)
  providerIntentId String?  @map("provider_intent_id") @db.VarChar(160)
  idempotencyKey   String   @map("idempotency_key") @db.VarChar(128)
  amountMinor      BigInt   @map("amount_minor")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  status           String   @default("CREATED") @db.VarChar(24)
  clientSecretHash String?  @map("client_secret_hash") @db.Text
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  order          Order?               @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  subscription   Subscription?        @relation(fields: [tenantId, subscriptionId], references: [tenantId, id], onDelete: Restrict)
  paymentAccount PaymentAccount?      @relation(fields: [tenantId, paymentAccountId], references: [tenantId, id], onDelete: Restrict)
  attempts       PaymentAttempt[]
  transactions   PaymentTransaction[]

  // [SQL-PART-UQ] (provider, provider_intent_id) WHERE provider_intent_id IS NOT NULL
  @@unique([tenantId, id])
  @@unique([tenantId, idempotencyKey])
  @@map("payment_intents")
}

model PaymentAttempt {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  paymentIntentId    String   @map("payment_intent_id") @db.Uuid
  attemptNumber      Int      @default(1) @map("attempt_number") @db.SmallInt
  providerAttemptId  String?  @map("provider_attempt_id") @db.VarChar(160)
  paymentMethodBrand String?  @map("payment_method_brand") @db.VarChar(32)
  last4              String?  @db.Char(4)
  declineCode        String?  @map("decline_code") @db.VarChar(64)
  status             String   @db.VarChar(24)
  attemptedAt        DateTime @default(now()) @map("attempted_at") @db.Timestamptz(3)

  paymentIntent PaymentIntent @relation(fields: [tenantId, paymentIntentId], references: [tenantId, id], onDelete: Restrict)

  @@unique([paymentIntentId, attemptNumber])
  @@map("payment_attempts")
}

model PaymentTransaction {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  paymentIntentId   String   @map("payment_intent_id") @db.Uuid
  orderId           String?  @map("order_id") @db.Uuid
  provider          String   @db.VarChar(24)
  providerTxnId     String   @map("provider_txn_id") @db.VarChar(160)
  txnType           String   @default("CHARGE") @map("txn_type") @db.VarChar(20)
  grossMinor        BigInt   @map("gross_minor")
  processorFeeMinor BigInt   @default(0) @map("processor_fee_minor")
  platformFeeMinor  BigInt   @default(0) @map("platform_fee_minor")
  netMinor          BigInt   @map("net_minor")
  refundedMinor     BigInt   @default(0) @map("refunded_minor")
  currencyCode      String   @default("USD") @map("currency_code") @db.Char(3)
  settledAt         DateTime @default(now()) @map("settled_at") @db.Timestamptz(3)

  paymentIntent PaymentIntent @relation(fields: [tenantId, paymentIntentId], references: [tenantId, id], onDelete: Restrict)
  order         Order?        @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  refunds       Refund[]

  @@unique([tenantId, id])
  @@unique([provider, providerTxnId])
  @@map("payment_transactions")
}

// [SQL-IMMUTABLE] · [SQL-RLS HYBRID]
model PaymentWebhookEvent {
  id                  String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String?   @map("tenant_id") @db.Uuid
  provider            String    @db.VarChar(24)
  providerEventId     String    @map("provider_event_id") @db.VarChar(160)
  eventType           String    @map("event_type") @db.VarChar(100)
  isSignatureVerified Boolean   @default(false) @map("is_signature_verified")
  payloadJson         Json      @map("payload_jsonb") @db.JsonB
  processingStatus    String    @default("RECEIVED") @map("processing_status") @db.VarChar(20)
  attempts            Int       @default(0) @db.SmallInt
  errorDetail         String?   @map("error_detail") @db.Text
  receivedAt          DateTime  @default(now()) @map("received_at") @db.Timestamptz(3)
  processedAt         DateTime? @map("processed_at") @db.Timestamptz(3)

  @@unique([provider, providerEventId])
  @@map("payment_webhook_events")
}

model Refund {
  id                   String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId             String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  paymentTransactionId String   @map("payment_transaction_id") @db.Uuid
  orderId              String?  @map("order_id") @db.Uuid
  provider             String   @db.VarChar(24)
  providerRefundId     String?  @map("provider_refund_id") @db.VarChar(160)
  idempotencyKey       String   @map("idempotency_key") @db.VarChar(128)
  amountMinor          BigInt   @map("amount_minor")
  currencyCode         String   @default("USD") @map("currency_code") @db.Char(3)
  reason               String?  @db.VarChar(255)
  status               String   @default("PENDING") @db.VarChar(16)
  requestedByUserId    String?  @map("requested_by_user_id") @db.Uuid
  createdAt            DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt            DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  transaction   PaymentTransaction   @relation(fields: [tenantId, paymentTransactionId], references: [tenantId, id], onDelete: Restrict)
  order         Order?               @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  cancellations TicketCancellation[]
  creditNotes   CreditNote[]

  // [SQL-PART-UQ] (provider, provider_refund_id) WHERE provider_refund_id IS NOT NULL
  @@unique([tenantId, id])
  @@unique([tenantId, idempotencyKey])
  @@map("refunds")
}

model LedgerAccount {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId     String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  code         String   @db.VarChar(48)
  name         String   @db.VarChar(120)
  accountType  String   @map("account_type") @db.VarChar(16)
  currencyCode String   @default("USD") @map("currency_code") @db.Char(3)
  isSystem     Boolean  @default(true) @map("is_system")
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  postings LedgerPosting[]

  @@unique([tenantId, id])
  @@unique([tenantId, code, currencyCode])
  @@map("ledger_accounts")
}

// [SQL-IMMUTABLE post-POSTED] · [SQL-RLS] · [SQL-DEFERRED-TRG SUM(DR)=SUM(CR)]
model LedgerJournal {
  id                  String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId            String    @map("tenant_id") @db.Uuid
  journalNumber       String    @map("journal_number") @db.VarChar(48)
  idempotencyKey      String    @map("idempotency_key") @db.VarChar(128)
  sourceType          String    @map("source_type") @db.VarChar(24)
  sourceId            String?   @map("source_id") @db.Uuid
  currencyCode        String    @default("USD") @map("currency_code") @db.Char(3)
  description         String?   @db.VarChar(300)
  reversalOfJournalId String?   @map("reversal_of_journal_id") @db.Uuid
  status              String    @default("DRAFT") @db.VarChar(16)
  postedAt            DateTime? @map("posted_at") @db.Timestamptz(3)
  createdAt           DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  reversalOf LedgerJournal?  @relation("JournalReversal", fields: [tenantId, reversalOfJournalId], references: [tenantId, id], onDelete: Restrict)
  reversals  LedgerJournal[] @relation("JournalReversal")
  postings   LedgerPosting[]
  invoices   Invoice[]

  @@unique([tenantId, id])
  @@unique([tenantId, journalNumber])
  @@unique([tenantId, idempotencyKey])
  @@map("ledger_journals")
}

// [SQL-IMMUTABLE] · [SQL-RLS] · [SQL-CHK] XOR DR/CR
model LedgerPosting {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId     String   @map("tenant_id") @db.Uuid
  journalId    String   @map("journal_id") @db.Uuid
  accountId    String   @map("account_id") @db.Uuid
  debitMinor   BigInt   @default(0) @map("debit_minor")
  creditMinor  BigInt   @default(0) @map("credit_minor")
  currencyCode String   @default("USD") @map("currency_code") @db.Char(3)
  memo         String?  @db.VarChar(255)
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  journal LedgerJournal @relation(fields: [tenantId, journalId], references: [tenantId, id], onDelete: Restrict)
  account LedgerAccount @relation(fields: [tenantId, accountId], references: [tenantId, id], onDelete: Restrict)

  @@index([tenantId, journalId])
  @@index([tenantId, accountId, createdAt(sort: Desc)])
  @@map("ledger_postings")
}

model TenantSequence {
  id         String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId   String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  seriesKey  String   @map("series_key") @db.VarChar(32)
  fiscalYear Int      @map("fiscal_year") @db.SmallInt
  lastValue  BigInt   @default(0) @map("last_value")
  updatedAt  DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@unique([tenantId, seriesKey, fiscalYear])
  @@map("tenant_sequences")
}

// [SQL-IMMUTABLE post-ISSUED] · [SQL-RLS]
model Invoice {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String   @map("tenant_id") @db.Uuid
  orderId       String?  @map("order_id") @db.Uuid
  journalId     String?  @map("journal_id") @db.Uuid
  pdfFileId     String?  @map("pdf_file_id") @db.Uuid
  invoiceNumber String   @map("invoice_number") @db.VarChar(48)
  invoiceKind   String   @default("TENANT_ORDER") @map("invoice_kind") @db.VarChar(20)
  status        String   @default("ISSUED") @db.VarChar(16)
  subtotalMinor BigInt   @map("subtotal_minor")
  taxMinor      BigInt   @default(0) @map("tax_minor")
  totalMinor    BigInt   @map("total_minor")
  currencyCode  String   @default("USD") @map("currency_code") @db.Char(3)
  snapshotJson  Json     @map("snapshot_jsonb") @db.JsonB
  issuedAt      DateTime @default(now()) @map("issued_at") @db.Timestamptz(3)

  order       Order?         @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  journal     LedgerJournal? @relation(fields: [tenantId, journalId], references: [tenantId, id], onDelete: Restrict)
  pdfFile     FileObject?    @relation(fields: [tenantId, pdfFileId], references: [tenantId, id], onDelete: Restrict)
  creditNotes CreditNote[]
  taxRecords  TaxRecord[]

  @@unique([tenantId, id])
  @@unique([tenantId, invoiceNumber])
  @@map("invoices")
}

// [SQL-IMMUTABLE] · [SQL-RLS]
model CreditNote {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid
  invoiceId        String   @map("invoice_id") @db.Uuid
  refundId         String?  @map("refund_id") @db.Uuid
  pdfFileId        String?  @map("pdf_file_id") @db.Uuid
  creditNoteNumber String   @map("credit_note_number") @db.VarChar(48)
  amountMinor      BigInt   @map("amount_minor")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  reason           String?  @db.VarChar(255)
  issuedAt         DateTime @default(now()) @map("issued_at") @db.Timestamptz(3)

  invoice Invoice     @relation(fields: [tenantId, invoiceId], references: [tenantId, id], onDelete: Restrict)
  refund  Refund?     @relation(fields: [tenantId, refundId], references: [tenantId, id], onDelete: Restrict)
  pdfFile FileObject? @relation(fields: [tenantId, pdfFileId], references: [tenantId, id], onDelete: Restrict)

  @@unique([tenantId, creditNoteNumber])
  @@map("credit_notes")
}

model TaxRecord {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  orderId          String?  @map("order_id") @db.Uuid
  invoiceId        String?  @map("invoice_id") @db.Uuid
  provider         String   @default("INTERNAL") @db.VarChar(32)
  countryCode      String   @map("country_code") @db.Char(2)
  regionCode       String?  @map("region_code") @db.VarChar(16)
  taxRateBps       Int      @default(0) @map("tax_rate_bps")
  taxableMinor     BigInt   @map("taxable_minor")
  taxAmountMinor   BigInt   @map("tax_amount_minor")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  isTaxIdValidated Boolean  @default(false) @map("is_tax_id_validated")
  recordedAt       DateTime @default(now()) @map("recorded_at") @db.Timestamptz(3)

  order   Order?   @relation(fields: [tenantId, orderId], references: [tenantId, id], onDelete: Restrict)
  invoice Invoice? @relation(fields: [tenantId, invoiceId], references: [tenantId, id], onDelete: Restrict)

  @@map("tax_records")
}

model ReconciliationRun {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  paymentAccountId String?  @map("payment_account_id") @db.Uuid
  periodStart      DateTime @map("period_start") @db.Timestamptz(3)
  periodEnd        DateTime @map("period_end") @db.Timestamptz(3)
  matchedCount     Int      @default(0) @map("matched_count")
  mismatchCount    Int      @default(0) @map("mismatch_count")
  diffMinor        BigInt   @default(0) @map("diff_minor")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  status           String   @default("COMPLETED") @db.VarChar(16)
  reportJson       Json     @default("{}") @map("report_jsonb") @db.JsonB
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  paymentAccount PaymentAccount? @relation(fields: [tenantId, paymentAccountId], references: [tenantId, id], onDelete: Restrict)

  @@map("reconciliation_runs")
}

model Plan {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  code              String   @unique @db.VarChar(32)
  name              String   @db.VarChar(80)
  monthlyPriceMinor BigInt   @default(0) @map("monthly_price_minor")
  annualPriceMinor  BigInt   @default(0) @map("annual_price_minor")
  currencyCode      String   @default("USD") @map("currency_code") @db.Char(3)
  entitlementsJson  Json     @default("{}") @map("entitlements_jsonb") @db.JsonB
  isPublic          Boolean  @default(true) @map("is_public")
  isActive          Boolean  @default(true) @map("is_active")
  sortOrder         Int      @default(0) @map("sort_order") @db.SmallInt
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt         DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  subscriptions Subscription[]

  @@map("plans")
}

model FeatureDefinition {
  key         String  @id @db.VarChar(128)
  name        String  @db.VarChar(120)
  valueType   String  @default("BOOLEAN") @map("value_type") @db.VarChar(16)
  unit        String? @db.VarChar(32)
  description String? @db.VarChar(255)

  tenantEntitlements TenantEntitlement[]

  @@map("feature_definitions")
}

model Subscription {
  id                     String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  planId                 String    @map("plan_id") @db.Uuid
  provider               String    @default("STRIPE") @db.VarChar(24)
  providerSubscriptionId String?   @map("provider_subscription_id") @db.VarChar(160)
  status                 String    @default("TRIALING") @db.VarChar(20)
  billingInterval        String    @default("MONTHLY") @map("billing_interval") @db.VarChar(12)
  currentPeriodStart     DateTime  @default(now()) @map("current_period_start") @db.Timestamptz(3)
  currentPeriodEnd       DateTime  @map("current_period_end") @db.Timestamptz(3)
  trialEndsAt            DateTime? @map("trial_ends_at") @db.Timestamptz(3)
  cancelAtPeriodEnd      Boolean   @default(false) @map("cancel_at_period_end")
  canceledAt             DateTime? @map("canceled_at") @db.Timestamptz(3)
  createdAt              DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt              DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant          Tenant             @relation(fields: [tenantId], references: [id], onDelete: Restrict)
  plan            Plan               @relation(fields: [planId], references: [id], onDelete: Restrict)
  items           SubscriptionItem[]
  billingInvoices BillingInvoice[]
  paymentIntents  PaymentIntent[]

  // [SQL-PART-UQ] (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL
  @@unique([tenantId, id])
  @@index([tenantId, status])
  @@map("subscriptions")
}

model SubscriptionItem {
  id              String @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String @map("tenant_id") @db.Uuid // [SQL-RLS]
  subscriptionId  String @map("subscription_id") @db.Uuid
  itemCode        String @map("item_code") @db.VarChar(64)
  quantity        Int    @default(1)
  unitAmountMinor BigInt @default(0) @map("unit_amount_minor")
  currencyCode    String @default("USD") @map("currency_code") @db.Char(3)

  subscription Subscription @relation(fields: [tenantId, subscriptionId], references: [tenantId, id], onDelete: Cascade)

  @@unique([subscriptionId, itemCode])
  @@map("subscription_items")
}

// [SQL-PART] RANGE (occurred_at) · [SQL-IMMUTABLE] · [SQL-RLS]
model UsageMeterEvent {
  id             String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  occurredAt     DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)
  tenantId       String   @map("tenant_id") @db.Uuid
  subscriptionId String?  @map("subscription_id") @db.Uuid
  metricKey      String   @map("metric_key") @db.VarChar(64)
  quantity       BigInt
  sourceModule   String   @map("source_module") @db.VarChar(32)
  idempotencyKey String   @map("idempotency_key") @db.VarChar(128)

  @@id([id, occurredAt])
  @@unique([tenantId, idempotencyKey, occurredAt])
  @@index([tenantId, metricKey, occurredAt(sort: Desc)])
  @@map("usage_meter_events")
}

model BillingInvoice {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  subscriptionId    String    @map("subscription_id") @db.Uuid
  provider          String    @default("STRIPE") @db.VarChar(24)
  providerInvoiceId String?   @map("provider_invoice_id") @db.VarChar(160)
  invoiceNumber     String?   @map("invoice_number") @db.VarChar(64)
  status            String    @default("OPEN") @db.VarChar(20)
  amountDueMinor    BigInt    @map("amount_due_minor")
  amountPaidMinor   BigInt    @default(0) @map("amount_paid_minor")
  currencyCode      String    @default("USD") @map("currency_code") @db.Char(3)
  hostedUrl         String?   @map("hosted_url") @db.Text
  dueAt             DateTime? @map("due_at") @db.Timestamptz(3)
  paidAt            DateTime? @map("paid_at") @db.Timestamptz(3)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  subscription    Subscription         @relation(fields: [tenantId, subscriptionId], references: [tenantId, id], onDelete: Restrict)
  transactions    BillingTransaction[]
  dunningAttempts DunningAttempt[]

  // [SQL-PART-UQ] (provider, provider_invoice_id) WHERE provider_invoice_id IS NOT NULL
  @@unique([tenantId, id])
  @@map("billing_invoices")
}

model BillingTransaction {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  billingInvoiceId String   @map("billing_invoice_id") @db.Uuid
  provider         String   @default("STRIPE") @db.VarChar(24)
  providerTxnId    String   @map("provider_txn_id") @db.VarChar(160)
  txnType          String   @default("CHARGE") @map("txn_type") @db.VarChar(20)
  amountMinor      BigInt   @map("amount_minor")
  currencyCode     String   @default("USD") @map("currency_code") @db.Char(3)
  status           String   @default("SUCCEEDED") @db.VarChar(16)
  occurredAt       DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  billingInvoice BillingInvoice @relation(fields: [tenantId, billingInvoiceId], references: [tenantId, id], onDelete: Restrict)

  @@unique([provider, providerTxnId])
  @@map("billing_transactions")
}

model DunningAttempt {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  billingInvoiceId String    @map("billing_invoice_id") @db.Uuid
  attemptNumber    Int       @default(1) @map("attempt_number") @db.SmallInt
  status           String    @default("SCHEDULED") @db.VarChar(16)
  failureReason    String?   @map("failure_reason") @db.VarChar(255)
  nextRetryAt      DateTime? @map("next_retry_at") @db.Timestamptz(3)
  attemptedAt      DateTime? @map("attempted_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  billingInvoice BillingInvoice @relation(fields: [tenantId, billingInvoiceId], references: [tenantId, id], onDelete: Cascade)

  @@map("dunning_attempts")
}
```

---

## 2.12 `database/prisma/schema/12_docs_crm_integ.prisma` (`27` Models · Tables `142–168`)

```prisma
// =============================================================================
// 12A. Documents & Electronic Signatures (Tables 142–147 · MOD-30, MOD-31)
// =============================================================================

model DocTemplate {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId     String   @map("workspace_id") @db.Uuid
  activeVersionId String?  @map("active_version_id") @db.Uuid // [SQL-DEF-FK]
  slug            Unsupported("citext")
  name            String   @db.VarChar(160)
  docType         String   @default("CONTRACT") @map("doc_type") @db.VarChar(24)
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant   Tenant               @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  versions DocTemplateVersion[] @relation("DocTemplateVersions")

  // [SQL-UQ] uq_doc_templates_ws_slug (tenant_id, workspace_id, slug)
  @@unique([tenantId, id])
  @@map("doc_templates")
}

model DocTemplateVersion {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String   @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE] [SQL-IMMUTABLE]
  workspaceId   String   @map("workspace_id") @db.Uuid
  templateId    String   @map("template_id") @db.Uuid
  versionNumber Int      @map("version_number")
  htmlSanitized String   @map("html_sanitized") @db.Text
  mergeTokens   String[] @default([]) @map("merge_tokens")
  cssStyles     String?  @map("css_styles") @db.Text
  pageSize      String   @default("LETTER") @map("page_size") @db.VarChar(16)
  publishedAt   DateTime @default(now()) @map("published_at") @db.Timestamptz(3)

  template      DocTemplate    @relation("DocTemplateVersions", fields: [tenantId, templateId], references: [tenantId, id], onDelete: Restrict)
  generatedDocs GeneratedDoc[]

  @@unique([tenantId, id])
  @@unique([templateId, versionNumber])
  @@map("doc_template_versions")
}

model GeneratedDoc {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId       String    @map("workspace_id") @db.Uuid
  templateVersionId String    @map("template_version_id") @db.Uuid
  fileId            String?   @map("file_id") @db.Uuid
  sourceEntityType  String    @map("source_entity_type") @db.VarChar(32)
  sourceEntityId    String    @map("source_entity_id") @db.Uuid
  renderStatus      String    @default("PENDING") @map("render_status") @db.VarChar(16)
  sha256Hash        String?   @map("sha256_hash") @db.Char(64)
  errorDetail       String?   @map("error_detail") @db.VarChar(255)
  renderedAt        DateTime? @map("rendered_at") @db.Timestamptz(3)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  templateVersion DocTemplateVersion @relation(fields: [tenantId, templateVersionId], references: [tenantId, id], onDelete: Restrict)
  file            FileObject?        @relation(fields: [tenantId, fileId], references: [tenantId, id], onDelete: Restrict)
  esignEnvelopes  EsignEnvelope[]

  @@unique([tenantId, id])
  @@index([tenantId, sourceEntityType, sourceEntityId], map: "idx_generated_docs_source")
  @@map("generated_docs")
}

model EsignEnvelope {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId        String    @map("workspace_id") @db.Uuid
  documentId         String    @map("document_id") @db.Uuid
  sealedFileId       String?   @map("sealed_file_id") @db.Uuid
  provider           String    @default("NATIVE") @db.VarChar(24)
  externalEnvelopeId String?   @map("external_envelope_id") @db.VarChar(160)
  routingMode        String    @default("SEQUENTIAL") @map("routing_mode") @db.VarChar(16)
  status             String    @default("DRAFT") @db.VarChar(20)
  sealedSha256       String?   @map("sealed_sha256") @db.Char(64)
  expiresAt          DateTime? @map("expires_at") @db.Timestamptz(3)
  completedAt        DateTime? @map("completed_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  document    GeneratedDoc     @relation(fields: [tenantId, documentId], references: [tenantId, id], onDelete: Restrict)
  sealedFile  FileObject?      @relation("SealedFile", fields: [tenantId, sealedFileId], references: [tenantId, id], onDelete: Restrict)
  signers     EsignSigner[]
  auditEvents EsignAuditEvent[]

  // [SQL-PART-UQ] uq_esign_envelopes_ext (provider, external_envelope_id) WHERE external_envelope_id IS NOT NULL
  @@unique([tenantId, id])
  @@index([tenantId, status, expiresAt], map: "idx_esign_envelopes_status")
  @@map("esign_envelopes")
}

model EsignSigner {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId       String    @map("workspace_id") @db.Uuid
  envelopeId        String    @map("envelope_id") @db.Uuid
  routingOrder      Int       @default(1) @map("routing_order") @db.SmallInt
  fullName          String    @map("full_name") @db.VarChar(160)
  emailNormalized   Unsupported("citext") @map("email_normalized")
  roleLabel         String    @default("SIGNER") @map("role_label") @db.VarChar(64)
  accessTokenHash   String    @unique @map("access_token_hash") @db.Text
  status            String    @default("PENDING") @db.VarChar(16)
  signatureFileId   String?   @map("signature_file_id") @db.Uuid
  consentAcceptedAt DateTime? @map("consent_accepted_at") @db.Timestamptz(3)
  signedAt          DateTime? @map("signed_at") @db.Timestamptz(3)

  envelope      EsignEnvelope    @relation(fields: [tenantId, envelopeId], references: [tenantId, id], onDelete: Cascade)
  signatureFile FileObject?      @relation(fields: [tenantId, signatureFileId], references: [tenantId, id], onDelete: SetNull)
  auditEvents   EsignAuditEvent[]

  @@unique([tenantId, id])
  @@index([tenantId, envelopeId, routingOrder], map: "idx_esign_signers_envelope")
  @@map("esign_signers")
}

model EsignAuditEvent {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE] [SQL-IMMUTABLE]
  workspaceId String   @map("workspace_id") @db.Uuid
  envelopeId  String   @map("envelope_id") @db.Uuid
  signerId    String?  @map("signer_id") @db.Uuid
  eventType   String   @map("event_type") @db.VarChar(32)
  ipAddress   String?  @map("ip_address") @db.Inet
  userAgent   String?  @map("user_agent") @db.VarChar(512)
  docSha256   String   @map("doc_sha256") @db.Char(64)
  prevHash    String   @map("prev_hash") @db.Char(64)
  entryHash   String   @map("entry_hash") @db.Char(64)
  occurredAt  DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  envelope EsignEnvelope @relation(fields: [tenantId, envelopeId], references: [tenantId, id], onDelete: Restrict)
  signer   EsignSigner?  @relation(fields: [tenantId, signerId], references: [tenantId, id], onDelete: SetNull)

  @@index([tenantId, envelopeId, occurredAt], map: "idx_esign_audit_envelope_time")
  @@map("esign_audit_events")
}

// =============================================================================
// 12B. CRM & Omnichannel Communications (Tables 148–159 · MOD-32–34)
// =============================================================================

model CrmCompany {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  name             String    @db.VarChar(200)
  domain           Unsupported("citext")?
  industry         String?   @db.VarChar(80)
  sizeTier         String?   @map("size_tier") @db.VarChar(32)
  websiteUrl       String?   @map("website_url") @db.Text
  customFieldsJson Json      @default("{}") @map("custom_fields_jsonb") @db.JsonB
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt        DateTime? @map("deleted_at") @db.Timestamptz(3)

  tenant   Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  contacts CrmContact[]
  sponsors EventSponsor[]

  // [SQL-PART-UQ] uq_crm_companies_domain_active (tenant_id, domain) WHERE domain IS NOT NULL AND deleted_at IS NULL
  // [SQL-GIN] gin_crm_companies_name_trgm (name gin_trgm_ops)
  @@unique([tenantId, id])
  @@map("crm_companies")
}

model CrmContact {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  companyId        String?   @map("company_id") @db.Uuid
  emailNormalized  Unsupported("citext") @map("email_normalized")
  firstName        String    @default("") @map("first_name") @db.VarChar(100)
  lastName         String    @default("") @map("last_name") @db.VarChar(100)
  phoneE164        String?   @map("phone_e164") @db.VarChar(24)
  jobTitle         String?   @map("job_title") @db.VarChar(140)
  tags             String[]  @default([])
  customFieldsJson Json      @default("{}") @map("custom_fields_jsonb") @db.JsonB
  searchTsv        Unsupported("tsvector")? @map("search_tsv")
  lockVersion      Int       @default(1) @map("lock_version")
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)
  deletedAt        DateTime? @map("deleted_at") @db.Timestamptz(3)

  tenant            Tenant                   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  company           CrmCompany?              @relation(fields: [tenantId, companyId], references: [tenantId, id], onDelete: SetNull)
  consentRecords    ConsentRecord[]
  commPreferences   CommunicationPreference?
  preferenceTokens  PreferenceToken[]
  speakers          EventSpeaker[]
  orders            Order[]
  attendees         EventAttendee[]
  pushSubscriptions PushSubscription[]

  // [SQL-PART-UQ] uq_crm_contacts_email_active (tenant_id, email_normalized) WHERE deleted_at IS NULL
  // [SQL-GIN] gin_crm_contacts_tsv, gin_crm_contacts_email_trgm, gin_crm_contacts_name_trgm, gin_crm_contacts_tags
  @@unique([tenantId, id])
  @@map("crm_contacts")
}

model CrmSegment {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  slug          Unsupported("citext")
  name          String    @db.VarChar(140)
  filterAstJson Json      @default("{}") @map("filter_ast_jsonb") @db.JsonB
  cachedCount   Int       @default(0) @map("cached_count")
  refreshedAt   DateTime? @map("refreshed_at") @db.Timestamptz(3)
  createdAt     DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant    Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  campaigns Campaign[]

  // [SQL-UQ] uq_crm_segments_slug (tenant_id, slug)
  @@unique([tenantId, id])
  @@map("crm_segments")
}

model ConsentRecord {
  id            String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId      String   @map("tenant_id") @db.Uuid // [SQL-RLS] [SQL-IMMUTABLE]
  contactId     String   @map("contact_id") @db.Uuid
  channel       String   @db.VarChar(24)
  action        String   @db.VarChar(16)
  sourceType    String   @map("source_type") @db.VarChar(32)
  sourceRefId   String?  @map("source_ref_id") @db.Uuid
  sourceIpHash  String?  @map("source_ip_hash") @db.Text
  policyVersion String   @default("1.0") @map("policy_version") @db.VarChar(32)
  recordedAt    DateTime @default(now()) @map("recorded_at") @db.Timestamptz(3)

  contact CrmContact @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: Restrict)

  @@index([tenantId, contactId, channel, recordedAt(sort: Desc)], map: "idx_consent_records_contact_channel")
  @@map("consent_records")
}

model CommunicationPreference {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  contactId       String   @map("contact_id") @db.Uuid
  emailMarketing  Boolean  @default(false) @map("email_marketing")
  smsEnabled      Boolean  @default(false) @map("sms_enabled")
  whatsappEnabled Boolean  @default(false) @map("whatsapp_enabled")
  eventReminders  Boolean  @default(true) @map("event_reminders")
  preferredLocale String   @default("en-US") @map("preferred_locale") @db.VarChar(16)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  contact CrmContact @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: Cascade)

  @@unique([tenantId, contactId])
  @@map("communication_preferences")
}

model MessageTemplate {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID]
  channel            String   @default("EMAIL") @db.VarChar(16)
  slug               Unsupported("citext")
  name               String   @db.VarChar(140)
  subject            String?  @db.VarChar(240)
  bodySanitized      String   @map("body_sanitized") @db.Text
  providerTemplateId String?  @map("provider_template_id") @db.VarChar(160)
  approvalStatus     String   @default("APPROVED") @map("approval_status") @db.VarChar(16)
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  campaigns Campaign[]

  // [SQL-FUNC-UQ] uq_msg_templates_scope_ch_slug (COALESCE(tenant_id, ZERO_UUID), channel, slug)
  @@map("message_templates")
}

model SenderDomain {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  domain             Unsupported("citext")
  verificationStatus String    @default("PENDING") @map("verification_status") @db.VarChar(16)
  dkimRecordsJson    Json      @default("[]") @map("dkim_records_jsonb") @db.JsonB
  spfVerified        Boolean   @default(false) @map("spf_verified")
  dmarcVerified      Boolean   @default(false) @map("dmarc_verified")
  verifiedAt         DateTime? @map("verified_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  // [SQL-UQ] uq_sender_domains_tenant_domain (tenant_id, domain)
  @@map("sender_domains")
}

model Campaign {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String    @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId    String    @map("workspace_id") @db.Uuid
  templateId     String    @map("template_id") @db.Uuid
  segmentId      String?   @map("segment_id") @db.Uuid
  eventId        String?   @map("event_id") @db.Uuid
  name           String    @db.VarChar(160)
  channel        String    @default("EMAIL") @db.VarChar(16)
  status         String    @default("DRAFT") @db.VarChar(16)
  scheduledAt    DateTime? @map("scheduled_at") @db.Timestamptz(3)
  recipientCount Int       @default(0) @map("recipient_count")
  sentCount      Int       @default(0) @map("sent_count")
  failedCount    Int       @default(0) @map("failed_count")
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt      DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  template MessageTemplate @relation(fields: [templateId], references: [id], onDelete: Restrict)
  segment  CrmSegment?     @relation(fields: [tenantId, segmentId], references: [tenantId, id], onDelete: SetNull)
  event    Event?          @relation(fields: [tenantId, eventId], references: [tenantId, id], onDelete: SetNull)

  // [SQL-PART-IDX] idx_campaigns_due (scheduled_at) WHERE status = 'SCHEDULED'
  @@unique([tenantId, id])
  @@index([tenantId, workspaceId, status], map: "idx_campaigns_ws_status")
  @@map("campaigns")
}

model MessageLog {
  id                String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3) // [SQL-PART] RANGE monthly
  tenantId          String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  campaignId        String?  @map("campaign_id") @db.Uuid // Logical ref
  contactId         String?  @map("contact_id") @db.Uuid // Logical ref
  templateId        String?  @map("template_id") @db.Uuid // Logical ref
  channel           String   @db.VarChar(16)
  provider          String   @db.VarChar(32)
  providerMessageId String?  @map("provider_message_id") @db.VarChar(160)
  recipientMasked   String   @map("recipient_masked") @db.VarChar(160)
  status            String   @default("QUEUED") @db.VarChar(20)
  errorCode         String?  @map("error_code") @db.VarChar(64)
  updatedAt         DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  // [SQL-PART-UQ] uq_msg_logs_provider_id (provider, provider_message_id, created_at) WHERE provider_message_id IS NOT NULL
  @@id([id, createdAt])
  @@index([tenantId, campaignId, status], map: "idx_msg_logs_tenant_campaign")
  @@index([tenantId, contactId, createdAt(sort: Desc)], map: "idx_msg_logs_contact")
  @@map("message_logs")
}

model SuppressionListEntry {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId    String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  channel     String   @db.VarChar(16)
  addressHash String   @map("address_hash") @db.Text
  reason      String   @db.VarChar(32)
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, channel, addressHash])
  @@map("suppression_list")
}

model InAppNotification {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  userId           String    @map("user_id") @db.Uuid
  notificationType String    @map("notification_type") @db.VarChar(48)
  title            String    @db.VarChar(160)
  body             String    @db.VarChar(500)
  actionUrl        String?   @map("action_url") @db.Text
  readAt           DateTime? @map("read_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  // [SQL-PART-IDX] idx_in_app_notif_unread (tenant_id, user_id, created_at DESC) WHERE read_at IS NULL
  @@map("in_app_notifications")
}

model PreferenceToken {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId  String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  contactId String   @map("contact_id") @db.Uuid
  tokenHash String   @unique @map("token_hash") @db.Text
  expiresAt DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  contact CrmContact @relation(fields: [tenantId, contactId], references: [tenantId, id], onDelete: Cascade)

  @@index([expiresAt], map: "idx_preference_tokens_ttl")
  @@map("preference_tokens")
}

// =============================================================================
// 12C. Integrations, Webhooks & Developer Platform (Tables 160–168 · MOD-35–37)
// =============================================================================

model IntegrationDefinition {
  id               String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  connectorKey     String  @unique @map("connector_key") @db.VarChar(48)
  name             String  @db.VarChar(120)
  category         String  @db.VarChar(32)
  authType         String  @default("OAUTH2") @map("auth_type") @db.VarChar(20)
  capabilitiesJson Json    @default("{}") @map("capabilities_jsonb") @db.JsonB
  iconUrl          String? @map("icon_url") @db.Text
  isActive         Boolean @default(true) @map("is_active")

  connections IntegrationConnection[]

  @@map("integration_definitions")
}

model IntegrationConnection {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  integrationId     String    @map("integration_id") @db.Uuid
  externalAccountId String    @map("external_account_id") @db.VarChar(160)
  displayLabel      String?   @map("display_label") @db.VarChar(160)
  status            String    @default("CONNECTED") @db.VarChar(16)
  scopes            String[]  @default([])
  connectedByUserId String?   @map("connected_by_user_id") @db.Uuid
  lastSyncAt        DateTime? @map("last_sync_at") @db.Timestamptz(3)
  lastErrorCode     String?   @map("last_error_code") @db.VarChar(64)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt         DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant      Tenant                 @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  integration IntegrationDefinition  @relation(fields: [integrationId], references: [id], onDelete: Restrict)
  credentials IntegrationCredential?
  syncRecords IntegrationSyncRecord[]

  @@unique([tenantId, id])
  @@unique([tenantId, integrationId, externalAccountId])
  @@map("integration_connections")
}

model IntegrationCredential {
  id                     String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId               String    @map("tenant_id") @db.Uuid // [SQL-RLS] [KMS]
  connectionId           String    @unique @map("connection_id") @db.Uuid
  accessTokenCiphertext  Bytes?    @map("access_token_ciphertext")
  refreshTokenCiphertext Bytes?    @map("refresh_token_ciphertext")
  apiSecretCiphertext    Bytes?    @map("api_secret_ciphertext")
  kmsKeyId               String    @map("kms_key_id") @db.VarChar(255)
  encryptionVersion      Int       @default(1) @map("encryption_version") @db.SmallInt
  tokenExpiresAt         DateTime? @map("token_expires_at") @db.Timestamptz(3)
  updatedAt              DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  connection IntegrationConnection @relation(fields: [tenantId, connectionId], references: [tenantId, id], onDelete: Cascade)

  @@unique([tenantId, connectionId])
  @@map("integration_credentials")
}

model IntegrationSyncRecord {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  connectionId     String    @map("connection_id") @db.Uuid
  objectType       String    @map("object_type") @db.VarChar(48)
  direction        String    @db.VarChar(12)
  status           String    @default("RUNNING") @db.VarChar(16)
  recordsProcessed Int       @default(0) @map("records_processed")
  recordsFailed    Int       @default(0) @map("records_failed")
  cursorToken      String?   @map("cursor_token") @db.VarChar(512)
  startedAt        DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  finishedAt       DateTime? @map("finished_at") @db.Timestamptz(3)

  connection IntegrationConnection @relation(fields: [tenantId, connectionId], references: [tenantId, id], onDelete: Cascade)

  @@index([tenantId, connectionId, startedAt(sort: Desc)], map: "idx_integ_sync_conn_time")
  @@map("integration_sync_records")
}

model WebhookEndpoint {
  id                      String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String    @map("tenant_id") @db.Uuid // [SQL-RLS] [KMS]
  targetUrl               String    @map("target_url") @db.Text
  description             String?   @db.VarChar(240)
  signingSecretCiphertext Bytes     @map("signing_secret_ciphertext")
  kmsKeyId                String    @map("kms_key_id") @db.VarChar(255)
  subscribedEvents        String[]  @default([]) @map("subscribed_events")
  isActive                Boolean   @default(true) @map("is_active")
  consecutiveFailures     Int       @default(0) @map("consecutive_failures") @db.SmallInt
  disabledAt              DateTime? @map("disabled_at") @db.Timestamptz(3)
  createdAt               DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt               DateTime  @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  // [SQL-PART-IDX] idx_webhook_endpoints_active (tenant_id) WHERE is_active = true
  // [SQL-GIN] gin_webhook_endpoints_events (subscribed_events)
  @@unique([tenantId, id])
  @@map("webhook_endpoints")
}

model WebhookDelivery {
  id                       String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  attemptedAt              DateTime @default(now()) @map("attempted_at") @db.Timestamptz(3) // [SQL-PART] RANGE monthly
  tenantId                 String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  endpointId               String   @map("endpoint_id") @db.Uuid // Logical ref
  eventId                  String   @map("event_id") @db.Uuid
  eventType                String   @map("event_type") @db.VarChar(80)
  attemptNumber            Int      @default(1) @map("attempt_number") @db.SmallInt
  httpStatus               Int?     @map("http_status") @db.SmallInt
  latencyMs                Int?     @map("latency_ms")
  status                   String   @db.VarChar(16)
  responseExcerptSanitized String?  @map("response_excerpt_sanitized") @db.VarChar(1024)

  @@id([id, attemptedAt])
  @@index([tenantId, endpointId, attemptedAt(sort: Desc)], map: "idx_webhook_deliv_endpoint_time")
  @@map("webhook_deliveries")
}

model InboundWebhook {
  id                      String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId                String   @map("tenant_id") @db.Uuid // [SQL-RLS] [KMS]
  workflowId              String?  @map("workflow_id") @db.Uuid
  sourceName              String   @map("source_name") @db.VarChar(80)
  endpointTokenHash       String   @unique @map("endpoint_token_hash") @db.Text
  hmacHeaderName          String?  @map("hmac_header_name") @db.VarChar(64)
  signingSecretCiphertext Bytes?   @map("signing_secret_ciphertext")
  isActive                Boolean  @default(true) @map("is_active")
  createdAt               DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant   Tenant    @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  workflow Workflow? @relation(fields: [tenantId, workflowId], references: [tenantId, id], onDelete: SetNull)

  @@map("inbound_webhooks")
}

model ApiKey {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  name             String    @db.VarChar(120)
  environment      String    @default("LIVE") @db.VarChar(8)
  keyPrefix        String    @map("key_prefix") @db.VarChar(20)
  keyHash          String    @map("key_hash") @db.Text
  scopes           String[]  @default([])
  ipAllowlistCidrs String[]  @default([]) @map("ip_allowlist_cidrs")
  createdByUserId  String?   @map("created_by_user_id") @db.Uuid
  lastUsedAt       DateTime? @map("last_used_at") @db.Timestamptz(3)
  expiresAt        DateTime? @map("expires_at") @db.Timestamptz(3)
  revokedAt        DateTime? @map("revoked_at") @db.Timestamptz(3)
  createdAt        DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  // [SQL-PART-IDX] idx_api_keys_tenant_active (tenant_id) WHERE revoked_at IS NULL
  @@unique([keyPrefix, keyHash])
  @@map("api_keys")
}

model DeveloperApp {
  id               String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId         String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  name             String   @db.VarChar(120)
  clientId         String   @unique @map("client_id") @db.VarChar(80)
  clientSecretHash String   @map("client_secret_hash") @db.Text
  redirectUris     String[] @default([]) @map("redirect_uris")
  scopes           String[] @default([])
  status           String   @default("ACTIVE") @db.VarChar(16)
  createdAt        DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt        DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@map("developer_apps")
}
```

---

## 2.13 `database/prisma/schema/13_analytics_admin_infra.prisma` (`18` Models · Tables `169–186`)

```prisma
// =============================================================================
// 13. Analytics, Privacy, Security, Platform Admin & Infra (Tables 169–186)
// =============================================================================

model AnalyticsEvent {
  id             String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  occurredAt     DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3) // [SQL-PART] RANGE monthly
  tenantId       String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId    String?  @map("workspace_id") @db.Uuid
  eventId        String?  @map("event_id") @db.Uuid
  eventName      String   @map("event_name") @db.VarChar(64)
  entityType     String?  @map("entity_type") @db.VarChar(32)
  entityId       String?  @map("entity_id") @db.Uuid
  actorAnonId    String?  @map("actor_anon_id") @db.VarChar(64)
  propertiesJson Json     @default("{}") @map("properties_jsonb") @db.JsonB

  // [SQL-PART-IDX] idx_analytics_events_event_time (tenant_id, event_id, occurred_at DESC) WHERE event_id IS NOT NULL
  @@id([id, occurredAt])
  @@index([tenantId, eventName, occurredAt(sort: Desc)], map: "idx_analytics_events_tenant_name_time")
  @@map("analytics_events")
}

model AnalyticsRollup {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  workspaceId       String?  @map("workspace_id") @db.Uuid
  eventId           String?  @map("event_id") @db.Uuid
  metricKey         String   @map("metric_key") @db.VarChar(64)
  bucketGranularity String   @default("DAY") @map("bucket_granularity") @db.VarChar(12)
  bucketStart       DateTime @map("bucket_start") @db.Timestamptz(3)
  dimensionHash     String   @map("dimension_hash") @db.Char(32)
  dimensionsJson    Json     @default("{}") @map("dimensions_jsonb") @db.JsonB
  metricValue       Decimal  @default(0) @map("metric_value") @db.Decimal(20, 4)
  sampleCount       BigInt   @default(0) @map("sample_count")
  updatedAt         DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, metricKey, bucketGranularity, bucketStart, dimensionHash])
  @@index([tenantId, eventId, metricKey, bucketStart(sort: Desc)], map: "idx_analytics_rollups_lookup")
  @@map("analytics_rollups")
}

model CustomReport {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String   @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId     String   @map("workspace_id") @db.Uuid
  name            String   @db.VarChar(160)
  queryAstJson    Json     @default("{}") @map("query_ast_jsonb") @db.JsonB
  chartConfigJson Json     @default("{}") @map("chart_config_jsonb") @db.JsonB
  visibility      String   @default("WORKSPACE") @db.VarChar(16)
  createdByUserId String?  @map("created_by_user_id") @db.Uuid
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant    Tenant            @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  schedules ScheduledReport[]

  @@unique([tenantId, id])
  @@map("custom_reports")
}

model ScheduledReport {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS WORKSPACE]
  workspaceId     String    @map("workspace_id") @db.Uuid
  reportId        String    @map("report_id") @db.Uuid
  cronExpr        String    @map("cron_expr") @db.VarChar(64)
  timezone        String    @default("UTC") @db.VarChar(64)
  format          String    @default("CSV") @db.VarChar(8)
  recipientEmails String[]  @default([]) @map("recipient_emails")
  isActive        Boolean   @default(true) @map("is_active")
  lastRunAt       DateTime? @map("last_run_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  report CustomReport @relation(fields: [tenantId, reportId], references: [tenantId, id], onDelete: Cascade)

  @@map("scheduled_reports")
}

model AsyncExport {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  requestedByUserId  String?   @map("requested_by_user_id") @db.Uuid
  outputFileId       String?   @map("output_file_id") @db.Uuid
  exportType         String    @map("export_type") @db.VarChar(32)
  format             String    @default("CSV") @db.VarChar(8)
  status             String    @default("QUEUED") @db.VarChar(16)
  rowCount           BigInt?   @map("row_count")
  includesUnmaskedPii Boolean  @default(false) @map("includes_unmasked_pii")
  filtersJson        Json      @default("{}") @map("filters_jsonb") @db.JsonB
  expiresAt          DateTime? @map("expires_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant     Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outputFile FileObject? @relation(fields: [tenantId, outputFileId], references: [tenantId, id], onDelete: SetNull)

  @@index([tenantId, status, createdAt(sort: Desc)], map: "idx_async_exports_tenant_status")
  @@map("async_exports")
}

model DataRetentionPolicy {
  id         String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId   String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  dataClass  String   @map("data_class") @db.VarChar(48)
  retainDays Int      @map("retain_days")
  action     String   @default("ARCHIVE") @db.VarChar(16)
  updatedAt  DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, dataClass])
  @@map("data_retention_policies")
}

model LegalHold {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId        String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  scopeType       String    @map("scope_type") @db.VarChar(24)
  scopeRefId      String?   @map("scope_ref_id") @db.VarChar(128)
  matterReference String    @map("matter_reference") @db.VarChar(120)
  reason          String    @db.Text
  isActive        Boolean   @default(true) @map("is_active")
  createdByUserId String?   @map("created_by_user_id") @db.Uuid
  releasedAt      DateTime? @map("released_at") @db.Timestamptz(3)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Restrict)

  // [SQL-PART-IDX] idx_legal_holds_active (tenant_id, scope_type) WHERE is_active = true
  @@map("legal_holds")
}

model DsrRequest {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId           String    @map("tenant_id") @db.Uuid // [SQL-RLS]
  requestType        String    @map("request_type") @db.VarChar(16)
  subjectEmailHash   String    @map("subject_email_hash") @db.Text
  status             String    @default("RECEIVED") @db.VarChar(24)
  isLegalHoldBlocked Boolean   @default(false) @map("is_legal_hold_blocked")
  requestedByUserId  String?   @map("requested_by_user_id") @db.Uuid
  proofFileId        String?   @map("proof_file_id") @db.Uuid
  dueAt              DateTime  @map("due_at") @db.Timestamptz(3)
  completedAt        DateTime? @map("completed_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant    Tenant      @relation(fields: [tenantId], references: [id], onDelete: Restrict)
  proofFile FileObject? @relation(fields: [tenantId, proofFileId], references: [tenantId, id], onDelete: SetNull)

  @@index([tenantId, status, dueAt], map: "idx_dsr_requests_due")
  @@map("dsr_requests")
}

model SecurityAuditLog {
  id                     String   @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  occurredAt             DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3) // [SQL-PART] RANGE monthly
  tenantId               String?  @map("tenant_id") @db.Uuid // [SQL-RLS] nullable for global admin [SQL-IMMUTABLE]
  actorUserId            String?  @map("actor_user_id") @db.Uuid
  actorType              String   @default("USER") @map("actor_type") @db.VarChar(16)
  impersonationSessionId String?  @map("impersonation_session_id") @db.Uuid // Logical ref
  severity               String   @default("INFO") @db.VarChar(12)
  eventCategory          String   @map("event_category") @db.VarChar(48)
  targetRef              String?  @map("target_ref") @db.VarChar(200)
  ipHash                 String?  @map("ip_hash") @db.Text
  correlationId          String?  @map("correlation_id") @db.VarChar(64)
  metadataRedactedJson   Json     @default("{}") @map("metadata_redacted_jsonb") @db.JsonB
  prevHash               String   @map("prev_hash") @db.Char(64)
  entryHash              String   @map("entry_hash") @db.Char(64)

  // [SQL-PART-IDX] idx_sec_audit_sev_time (severity, occurred_at DESC) WHERE severity IN ('HIGH','CRITICAL')
  @@id([id, occurredAt])
  @@index([tenantId, occurredAt(sort: Desc)], map: "idx_sec_audit_tenant_time")
  @@map("security_audit_logs")
}

model ComplianceEvidenceSnapshot {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId       String?  @map("tenant_id") @db.Uuid // [SQL-RLS HYBRID] [SQL-IMMUTABLE]
  controlId      String   @map("control_id") @db.VarChar(32)
  result         String   @db.VarChar(12)
  artifactFileId String?  @map("artifact_file_id") @db.Uuid // Logical ref
  summaryJson    Json     @default("{}") @map("summary_jsonb") @db.JsonB
  capturedAt     DateTime @default(now()) @map("captured_at") @db.Timestamptz(3)

  @@map("compliance_evidence_snapshots")
}

model FeatureFlag {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  flagKey             String   @unique @map("flag_key") @db.VarChar(128)
  description         String?  @db.VarChar(255)
  defaultEnabled      Boolean  @default(false) @map("default_enabled")
  rolloutPct          Int      @default(0) @map("rollout_pct") @db.SmallInt
  targetPlanCodes     String[] @default([]) @map("target_plan_codes")
  tenantOverridesJson Json     @default("{}") @map("tenant_overrides_jsonb") @db.JsonB
  updatedAt           DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@map("feature_flags")
}

model SystemSetting {
  key             String   @id @db.VarChar(128)
  valueJson       Json     @default("{}") @map("value_jsonb") @db.JsonB
  isSecretRef     Boolean  @default(false) @map("is_secret_ref")
  description     String?  @db.VarChar(255)
  updatedByUserId String?  @map("updated_by_user_id") @db.Uuid
  updatedAt       DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@map("system_settings")
}

model ImpersonationSession {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  adminUserId      String    @map("admin_user_id") @db.Uuid // [SQL-IMMUTABLE]
  targetTenantId   String    @map("target_tenant_id") @db.Uuid
  supportTicketRef String    @map("support_ticket_ref") @db.VarChar(64)
  reason           String    @db.VarChar(512)
  mfaVerifiedAt    DateTime  @map("mfa_verified_at") @db.Timestamptz(3)
  startedAt        DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  expiresAt        DateTime  @map("expires_at") @db.Timestamptz(3) // [SQL-CHK] <= started_at + 30m
  endedAt          DateTime? @map("ended_at") @db.Timestamptz(3)

  adminUser    User   @relation("AdminImpersonator", fields: [adminUserId], references: [id], onDelete: Restrict)
  targetTenant Tenant @relation(fields: [targetTenantId], references: [id], onDelete: Restrict)

  @@index([adminUserId, startedAt(sort: Desc)], map: "idx_impersonation_admin_time")
  @@index([targetTenantId, startedAt(sort: Desc)], map: "idx_impersonation_target")
  @@map("impersonation_sessions")
}

model IncidentRecord {
  id               String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  incidentCode     String    @unique @map("incident_code") @db.VarChar(32)
  title            String    @db.VarChar(200)
  severity         String    @db.VarChar(8)
  status           String    @default("INVESTIGATING") @db.VarChar(16)
  affectedServices String[]  @default([]) @map("affected_services")
  ownerUserId      String?   @map("owner_user_id") @db.Uuid
  postmortemUrl    String?   @map("postmortem_url") @db.Text
  startedAt        DateTime  @default(now()) @map("started_at") @db.Timestamptz(3)
  resolvedAt       DateTime? @map("resolved_at") @db.Timestamptz(3)

  @@map("incident_records")
}

model AbuseTakedown {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  targetTenantId String   @map("target_tenant_id") @db.Uuid
  resourceType   String   @map("resource_type") @db.VarChar(32)
  resourceId     String   @map("resource_id") @db.Uuid
  reason         String   @db.Text
  actionTaken    String   @map("action_taken") @db.VarChar(32)
  actorUserId    String?  @map("actor_user_id") @db.Uuid
  createdAt      DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  targetTenant Tenant @relation(fields: [targetTenantId], references: [id], onDelete: Restrict)

  @@map("abuse_takedowns")
}

model OutboxEvent {
  id             String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  eventId        String    @unique @default(dbgenerated("gen_random_uuid()")) @map("event_id") @db.Uuid
  tenantId       String?   @map("tenant_id") @db.Uuid // [SQL-RLS] nullable strictly for global events
  eventType      String    @map("event_type") @db.VarChar(100)
  schemaVersion  Int       @default(1) @map("schema_version") @db.SmallInt
  correlationId  String?   @map("correlation_id") @db.VarChar(64)
  causationId    String?   @map("causation_id") @db.Uuid
  hopDepth       Int       @default(0) @map("hop_depth") @db.SmallInt // [SQL-CHK] BETWEEN 0 AND 5
  idempotencyKey String?   @map("idempotency_key") @db.VarChar(160)
  payloadJson    Json      @default("{}") @map("payload_jsonb") @db.JsonB
  status         String    @default("PENDING") @db.VarChar(16)
  attempts       Int       @default(0) @db.SmallInt
  lastError      String?   @map("last_error") @db.Text
  nextAttemptAt  DateTime  @default(now()) @map("next_attempt_at") @db.Timestamptz(3)
  publishedAt    DateTime? @map("published_at") @db.Timestamptz(3)
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)

  // [SQL-PART-IDX] idx_outbox_relay_pending (next_attempt_at, id) WHERE status = 'PENDING'
  // [SQL-PART-IDX] idx_outbox_purge (published_at) WHERE status = 'PUBLISHED'
  @@map("outbox_events")
}

model IdempotencyKey {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  tenantId          String   @map("tenant_id") @db.Uuid // [SQL-RLS]
  scope             String   @db.VarChar(48)
  idempotencyKey    String   @map("idempotency_key") @db.VarChar(160)
  requestSha256     String   @map("request_sha256") @db.Char(64)
  responseStatus    Int?     @map("response_status") @db.SmallInt
  responseBodyJson  Json?    @map("response_body_jsonb") @db.JsonB
  expiresAt         DateTime @map("expires_at") @db.Timestamptz(3)
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([tenantId, scope, idempotencyKey])
  @@index([expiresAt], map: "idx_idempotency_keys_ttl")
  @@map("idempotency_keys")
}

model DrDrillReport {
  id                String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  drillDate         DateTime @map("drill_date") @db.Date // [SQL-IMMUTABLE]
  environment       String   @default("isolated-dr") @db.VarChar(24)
  rpoAchievedSec    Int      @map("rpo_achieved_sec")
  rtoAchievedSec    Int      @map("rto_achieved_sec")
  isRlsCheckPassed  Boolean  @default(false) @map("is_rls_check_passed")
  isSmokeTestPassed Boolean  @default(false) @map("is_smoke_test_passed")
  reportSummaryJson Json     @default("{}") @map("report_summary_jsonb") @db.JsonB
  createdAt         DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  @@map("dr_drill_reports")
}
```

> **Note for `PROMPT 025` Forward-Relation Alignment**: Before running `prisma validate`, ensure `Tenant` in `02_tenancy_rbac.prisma` declares the matching back-relation array fields for the `12_docs_crm_integ.prisma` and `13_analytics_admin_infra.prisma` relations above (`docTemplates`, `crmCompanies`, `crmContacts`, `crmSegments`, `senderDomains`, `suppressionEntries`, `integrationConnections`, `webhookEndpoints`, `inboundWebhooks`, `apiKeys`, `developerApps`, `analyticsRollups`, `customReports`, `asyncExports`, `dataRetentionPolicies`, `legalHolds`, `dsrRequests`, `idempotencyKeys`). All cross-file relation names (`SealedFile`, `AdminImpersonator`, `DocTemplateVersions`) are explicitly synchronized across files.

---

## 3. Prisma `7.x` Unsupported Features Checklist, Anti-Pattern Guardrails & `PROMPT 025` Validation Rules

### 3.1 Features Strictly Managed in Companion Raw SQL Migrations (Never Prisma DSL)

| PostgreSQL Feature | Tag Used in This Spec | Why Companion SQL Is Mandatory | Target Migration Wave |
| :--- | :--- | :--- | :---: |
| **`ENABLE` + `FORCE ROW LEVEL SECURITY` & `CREATE POLICY`** | `[SQL-RLS]`, `[SQL-RLS WORKSPACE]`, `[SQL-RLS HYBRID]` | Prisma schema language has no native RLS syntax; `prisma migrate diff` ignores policies. | Wave 9 |
| **Declarative `RANGE` monthly partitioning (`12` tables)** | `[SQL-PART]` | Prisma cannot emit `PARTITION BY RANGE (...)` or child partition DDL; partitions are created via SQL + `fn_ensure_monthly_partitions()`. | Wave 7 |
| **Named `CHECK` constraints** (enums, capacity, dates, XOR `DR/CR`, `hop_depth`, `≤30m` impersonation) | `[SQL-CHK]` | Prisma DSL does not support arbitrary `CHECK` predicates. | Wave 2–8 |
| **Partial unique indexes** (`WHERE deleted_at IS NULL`, `WHERE is_primary = true`, nullable provider IDs) | `[SQL-PART-UQ]` | Prisma `@@unique` cannot emit a `WHERE` clause. | Wave 2–10 |
| **Functional unique indexes** (`COALESCE(tenant_id, ZERO_UUID)` on `HYBRID` tables) | `[SQL-FUNC-UQ]` | Prisma cannot index expressions like `COALESCE(...)` or `lower(...)`. | Wave 2–10 |
| **Partial performance B-tree indexes** (`status = 'PENDING'`, `read_at IS NULL`, `revoked_at IS NULL`) | `[SQL-PART-IDX]` | Prisma `@@index` cannot emit partial predicates. | Wave 10 |
| **`GIN` (`jsonb_path_ops`, `tsvector`, `gin_trgm_ops`), `HNSW` (`pgvector`), & covering `INCLUDE` indexes** | `[SQL-GIN]`, `[SQL-HNSW]`, `[SQL-COVER]` | Operator classes, `HNSW` tuning (`m`, `ef_construction`), and `INCLUDE` clauses are SQL-only. | Wave 10 |
| **Triggers & Functions** (`fn_set_updated_at`, `fn_block_mutation`, `fn_check_journal_balanced`, hash chain, `SECURITY DEFINER` pre-tenant lookups) | `[SQL-IMMUTABLE]`, `[SQL-TRG]` | Prisma has no DDL support for PL/pgSQL functions or triggers. | Wave 9 |
| **Deferred circular `FOREIGN KEY` constraints** | `[SQL-DEF-FK]` | Prisma validates cyclical relations strictly; SQL `ALTER TABLE ... ADD CONSTRAINT` avoids deadlocks in Wave 8. | Wave 8 |
| **`citext`, `tsvector`, `vector(1536)` column types** | `Unsupported("...")` | Prisma models them as `Unsupported(...)`; typed read/write goes through parameterized `$queryRaw` / `$executeRaw` repositories with Zod DTOs. | Wave 1–6 |
| **Role grants (`REVOKE UPDATE, DELETE` from `app_runtime`)** | — | Database RBAC hardening lives solely in SQL migrations. | Wave 9 |

### 3.2 Mandatory Anti-Pattern Guardrails for Engineers

1. **Zero un-scoped queries**: Every tenant-scoped repository method MUST execute inside `withTenantContext(ctx, (tx) => ...)` (`SET LOCAL app.tenant_id`, `app.workspace_id`, `app.actor_user_id`), never against the bare singleton `prisma` client.
2. **Never use `db push` in Staging/Production**: `prisma db push` cannot safely emit companion SQL (`RLS`, triggers, partitions) and risks dropping hand-written constraints. Always use versioned SQL migrations (`prisma migrate deploy` / ordered SQL runner).
3. **Never interpolate raw SQL**: Use Prisma tagged template ``tx.$queryRaw`...` `` / ``tx.$executeRaw`...` `` with bound parameters exclusively — never `$queryRawUnsafe` with user input.
4. **Never project secret/hash columns into DTOs**: `password_hash`, `*_ciphertext`, `secret_hash`, `token_hash`, `key_hash`, `backup_codes_hash`, and `quiz_questions.answer_key_jsonb` must be omitted via explicit `select` blocks on public/API reads.
5. **No `prisma.$transaction` wrapping external network I/O**: Payment provider calls, email/SMS sends, LLM invocations, and S3 uploads occur **outside** DB transactions; coordinate durability via `outbox_events` (`ADR-005`).
6. **Zero Prisma native `enum` blocks for mutable business states**: Use `String` + `@db.VarChar(n)` mapped to TypeScript `as const` unions + Zod v4 schemas + PostgreSQL named `CHECK` constraints (`ADR-002` / `DOC-023`).
7. **Always pass `id` (app-generated UUIDv7)** on `create()` / `createMany()` for B-tree locality (`UDM-02`); `gen_random_uuid()` exists solely as a manual SQL fallback.

### 3.3 `PROMPT 025` Prisma Verification Gate Checklist

Before `PROMPT 025` is marked complete, CI MUST execute and pass:
1. `npx prisma format --check` and `npx prisma validate` across `database/prisma/schema/`.
2. `npx prisma generate` using `database/prisma.config.ts` (`@prisma/adapter-pg` driver adapter wired to `server/database/connection.ts` pool — **zero** connection URLs inside `.prisma` files).
3. Full schema creation on clean PostgreSQL 18 (and 16 compatibility job) via ordered SQL migrations (`Wave 1 → Wave 10`).
4. `prisma migrate diff --from-schema-datasource --to-schema-datamodel` reviewed strictly for zero missing columns/types (companion SQL objects are allow-listed).
5. `CT-04` catalog assertion verifying `relrowsecurity = true` and `relforcerowsecurity = true` on every `TENANT-RLS`, `WORKSPACE-RLS`, and `HYBRID` table.
6. Automated cross-tenant isolation test proving Tenant A receives `0` rows / `P2025` / error when attempting to read, update, or delete Tenant B records using `app_runtime`.
