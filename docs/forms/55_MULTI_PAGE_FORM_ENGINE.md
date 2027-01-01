# 55 — Multi-Page Form Engine

**Prompt:** 055 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Multi-Page Builder Operations
- **Create Page**: Via `+ Add Page` or `PAGE_BREAK` element.
- **Reorder Pages**: `movePage` swaps page order and updates `pageIndex` across pages and child sections.
- **Duplicate Page**: `duplicatePage` clones the page, child sections, and fields with unique keys.
- **Safe Delete**: `deletePage` prevents deleting the final remaining page.

## 2. Public Snapshot & Delivery
- **Migration `20270101002100_public_form_lookup_fn`**: `SECURITY DEFINER` function `public.fn_lookup_public_form(p_org_slug, p_form_slug)` enforces `status = 'PUBLISHED'`, `visibility IN ('PUBLIC', 'UNLISTED')`, and `tenants.status IN ('ACTIVE', 'TRIAL')`.
- **API Route**: `GET /api/v1/public/forms/:orgSlug/:formSlug` in `backend/src/forms/routes.ts`.
- **Frontend Route**: `/f/[orgSlug]/[formSlug]` rendering `PublicFormRenderer.tsx`.
