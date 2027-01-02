# 60 — Form Builder API Test Report

**Prompt:** 060 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Date:** 2027-01-02

## 1. Verified API Surface
- **Tenant Form CRUD & Drafts**: `GET/POST /api/v1/tenants/current/forms`, `GET/PATCH/DELETE /:formId`, `PUT /:formId/draft`, `POST /:formId/publish`, `POST /:formId/status`.
- **Themes & Assets**: `GET/POST /themes`, `PATCH/DELETE /themes/:themeId`, `POST /themes/:themeId/duplicate`, `POST /themes/assets`.
- **Conditional Logic**: `PUT /:formId/logic`, `POST /:formId/validate-preview`.
- **Access & Collaborators**: `PUT /:formId/access-rules`, `POST/DELETE /:formId/collaborators`.
- **Templates, Duplication & Versions**: `GET /templates`, `POST /from-template/:templateId`, `POST /templates/:templateId/duplicate`, `DELETE /templates/:templateId`, `POST /:formId/save-as-template`, `POST /:formId/duplicate`, `GET /:formId/versions`, `GET /:formId/versions/compare`, `POST /:formId/versions/:versionId/restore`.
- **Public Form Delivery & Submission**: `GET /api/v1/public/forms/:orgSlug/:formSlug`, `POST /verify-password`, `POST /submit`, `GET /assets/:tenantId/:fileId`.
