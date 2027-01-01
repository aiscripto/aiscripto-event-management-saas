# 53 — Form Builder API Integration

**Prompt**: 053 — Visual Drag-and-Drop Form Builder

---

## Endpoints Consumed (`useTenant().tenantFetch`)

| Action | Method & Path | Purpose |
|---|---|---|
| List Forms | `GET /api/v1/tenants/current/forms` | Populate `/forms` directory with search/status/type filters |
| Create Form | `POST /api/v1/tenants/current/forms` | Create standalone or event-linked draft form |
| Load Form | `GET /api/v1/tenants/current/forms/:formId` | Hydrate form metadata, sections, fields, and `lockVersion` |
| Save Metadata | `PATCH /api/v1/tenants/current/forms/:formId` | Persist title, description, formKind, visibility with `lockVersion` check |
| Save Structure | `PUT /api/v1/tenants/current/forms/:formId/draft` | Persist pages, nested sections, fields, options, and sort order |
| Publish | `POST /api/v1/tenants/current/forms/:formId/publish` | Mint immutable `FormVersion` and transition to `PUBLISHED` |
| Delete | `DELETE /api/v1/tenants/current/forms/:formId` | Soft-delete `DRAFT` or `ARCHIVED` form |
