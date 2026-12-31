# PROMPT 032 — Tenant Context Developer Guide

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Protecting Tenant-Scoped HTTP Routes

Always compose `requireAuth` followed by `requireTenantContext` (and `requireTenantPermission` or `requireTenantRole` when needed):

```ts
import { requireAuth } from '../auth/middleware.js';
import {
  requireTenantContext,
  requireTenantPermission,
} from '../tenancy/guards.js';

router.post(
  '/workspaces',
  requireAuth(authDeps),
  requireTenantContext(tenantService),
  requireTenantPermission('workspaces:write'),
  async (req, res, next) => {
    const tenant = req.tenant!; // Verified server-side TenantContext
    // ...
  },
);
```

## 2. Accessing Trusted Tenant Context in Downstream Services

Inside any request handler or `TenantJobExecutor` callback, downstream services can read the verified context from `AsyncLocalStorage` without accepting untrusted `tenantId` parameters:

```ts
import { requireTrustedTenantContext } from '../tenancy/context.js';

export async function listDomainItems() {
  const ctx = requireTrustedTenantContext(); // Throws 403 if missing
  return withTenantContext(
    { tenantId: ctx.tenantId, userId: ctx.userId },
    async (tx) => {
      // Tenant-isolated PostgreSQL query
    },
  );
}
```

## 3. Using Tenant-Isolated Caching

```ts
import { createTenantCache } from '../tenancy/isolation.js';

const cache = createTenantCache(redisClient); // Redis or bounded in-memory fallback
await cache.set(ctx.tenantId, 'events', eventId, payload, 300);
const cached = await cache.get(ctx.tenantId, 'events', eventId);

// Invalidates ONLY this tenant's keys in the 'events' namespace
await cache.invalidateTenant(ctx.tenantId, 'events');
```

## 4. Authorizing Realtime Channels & Broadcasts

```ts
import { createTenantRealtimeAuthorizer } from '../tenancy/isolation.js';

const realtime = createTenantRealtimeAuthorizer(tenantService, logger);

// On WebSocket / Socket.IO join:
const { room, context } = await realtime.authorizeChannelJoin(auth, {
  tenantId: requestedTenantId,
  scope: 'events',
  resourceId: eventId,
});
socket.join(room);

// Before emitting to a room:
realtime.assertBroadcastScope(ctx, room);
io.to(room).emit('event.updated', data);
```

## 5. Tenant-Scoped File Storage

```ts
import { createTenantFileAccessService } from '../tenancy/isolation.js';

const files = createTenantFileAccessService(storagePort, logger);

// Key is always prefixed with tenants/<ctx.tenantId>/<category>/...
const stored = await files.upload(ctx, {
  category: 'assets',
  fileName: 'banner.png',
  contentType: 'image/png',
  body: buffer,
});

// Cross-tenant keys are rejected with 404 Not Found
const url = await files.getSignedReadUrl(ctx, stored.key, 300);
```

## 6. Background Jobs & Queue Workers

```ts
import {
  buildTenantJobEnvelope,
  createTenantJobExecutor,
} from '../tenancy/isolation.js';

// Producer (inside authenticated request):
const envelope = buildTenantJobEnvelope({
  tenantId: ctx.tenantId,
  triggeredByUserId: ctx.userId,
  correlationId,
  jobType: 'workflow.execute',
  payload: { workflowId },
});
await queue.add('workflow.execute', envelope);

// Worker consumer (revalidates tenant status in PostgreSQL before running):
const jobExecutor = createTenantJobExecutor({ tenantRepository, logger });
await jobExecutor.runTenantJob(envelope, async (jobCtx, payload) => {
  // Runs inside isolated AsyncLocalStorage with verified jobCtx
});
```

## 7. Frontend Workspace Switching

Consume `useTenant()` from `frontend/src/tenancy/TenantContext.tsx`:
- Key any tenant-scoped React subtree or data-fetching container with `key={tenantScopeKey}` so switching organizations unmounts stale state immediately.
- Respect `tenantSwitching` to render a loading state instead of previous-tenant UI.
- Never render tenant resources when `activeTenant?.status !== 'ACTIVE'`.
