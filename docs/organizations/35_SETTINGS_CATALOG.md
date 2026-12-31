# PROMPT 035 — Organization Settings Catalog

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Settings Categories & Defaults (`backend/src/tenancy/settings-schema.ts`)

| Category | Fields | Default Values | Notes |
| :--- | :--- | :--- | :--- |
| **1. `general`** | `displayName`, `description`, `industry`, `websiteUrl`, `supportEmail`, `supportPhone` | Org name, nulls | Validated URL/email lengths |
| **2. `branding`** | `brandDisplayName`, `logoUrl`, `faviconUrl`, `primaryColor`, `accentColor`, `appearanceMode` | `#2563EB`, `#0F172A`, `light` | Blocks `javascript:`, `data:`, and `.svg`/`.svgz` URLs |
| **3. `localization`** | `language`, `timezone`, `dateFormat`, `timeFormat`, `numberFormat`, `displayCurrency` | `en-US`, `UTC`, `YYYY-MM-DD`, `24h`, `1,234.56`, `USD` | Validated via `Intl.DateTimeFormat`; `displayCurrency` is display-only (never alters billing currency) |
| **4. `notifications`** | `adminAlertsEnabled`, `membershipInvitationsEnabled`, `securityAlertsEnabled`, `operationalAlertsEnabled`, `eventWorkflowAlertsEnabled`, `digestFrequency` | All `true`, `IMMEDIATE` | Organization defaults only; never exposes private member preferences |
| **5. `security`** | `requireMfaForAdmins`, `requireMfaForAllMembers`, `sessionIdleTimeoutMinutes`, `allowedEmailDomains`, `ipAllowlistEnabled` | `false`, `false`, `480`, `[]`, `false` | Idle timeout bounded `15..1440` min |
| **6. `workspace`** | `defaultWorkspaceView`, `autoArchiveEventsAfterDays`, `allowMemberWorkspaceCreation`, `requireEventApprovalBeforePublish` | `dashboard`, `0`, `false`, `false` | Bounded `0..3650` days |
| **7. `features`** | `eventsEnabled`, `formsEnabled`, `surveysEnabled`, `ticketingEnabled`, `workflowsEnabled`, `aiAssistantsEnabled`, `analyticsEnabled`, `integrationsEnabled`, `crmEnabled` | All `true` | Gated by `tenant_entitlements` (`module.*`) |
| **8. `integrations`** | `webhooksEnabled`, `outboundWebhookRetryLimit`, `apiKeysAllowed` | `true`, `3`, `true` | Retry limit bounded `0..10` |
| **9. `enterprise`** | `ssoEnforcementMode`, `auditLogRetentionDays`, `customDomainEnabled` | `DISABLED`, `365`, `false` | Retention bounded `30..2555` days |
