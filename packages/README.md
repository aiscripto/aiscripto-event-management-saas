# Shared Workspace Packages (`packages/`)

Target pure, reusable TypeScript packages per `DOC-011` §1.2 and `DOC-013` §1:

| Package | Purpose | Dependency Rule |
| :--- | :--- | :--- |
| `packages/config/` | Shared TypeScript, ESLint, and environment validation config | Zero domain logic |
| `packages/contracts/` | Shared Zod 4 schemas, DTOs, error codes (`ERR-001`–`118`), event envelopes | Pure TS + Zod only |
| `packages/form-engine/` | Deterministic AST validator, conditional logic, non-`eval` formula calculator | Pure TS (zero DOM/Node/DB imports) |
| `packages/pricing-math/` | Integer minor-unit currency, discount, promo stacking, tax rounding | Pure TS (zero floats/IO) |
| `packages/qr-crypto/` | Shared Ed25519/HMAC QR payload verification helpers for offline check-in | Pure TS / Web Crypto |
| `packages/ui/` | Design tokens & accessible Radix/shadcn component library (`DOC-017`) | React + Tailwind only |
| `packages/api-client/` | Auto-generated OpenAPI 3.1 typed client SDK (`DOC-014`) | Generated from backend spec |

No business code or mock data is placed here during Prompt 019.
