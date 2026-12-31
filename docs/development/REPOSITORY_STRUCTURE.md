# Repository Structure Guide

Maps both the **preserved starter runtime** and the **approved target modular-monolith/monorepo structure** (`DOC-011`, `DOC-012`, `DOC-013`).

```text
/
├── server.ts                          # Express 4 full-stack entry point (env validation, health probes, Vite dev middleware)
├── server/
│   ├── config/
│   │   └── env.ts                     # Zod 4 startup environment validation (secret-safe)
│   └── health/
│       └── health.ts                  # Honest /health/live & /health/ready TCP probes
├── src/                               # Preserved working React 19 + Vite 8 + Tailwind 4 UI starter
│   ├── App.tsx                        # Main workspace shell
│   ├── main.tsx                       # Browser entry point
│   ├── index.css                      # Tailwind v4 design tokens
│   ├── types.ts                       # Frontend starter types
│   ├── assets/                        # Local visual assets
│   ├── components/                    # Existing interactive views
│   └── data/                          # Existing discovery/starter data
├── apps/                              # Approved target applications (activated post UD-01 approval)
│   └── README.md                      # Boundaries: api, web-portal, web-public, web-pwa, web-admin
├── packages/                          # Approved target pure shared packages
│   └── README.md                      # Boundaries: config, contracts, form-engine, pricing-math, qr-crypto, ui, api-client
├── database/                          # Reserved for Phase 06 (PostgreSQL schema, Prisma 7, FORCE RLS, seeds)
│   └── README.md
├── infrastructure/
│   └── docker/
│       ├── docker-compose.yml         # PostgreSQL 18 (pgvector), PgBouncer, dual Redis, MinIO, Mailpit, ClamAV/OTel profiles
│       ├── init-postgres.sql          # Extensions bootstrap (vector, pg_trgm, citext, pgcrypto)
│       └── README.md
├── scripts/
│   ├── check-env.ts                   # Masked environment validator CLI
│   └── verify-repo.ts                 # Required structure, .gitignore, and secret-pattern checker
├── tests/
│   ├── README.md                      # Pyramid overview (unit, integration, e2e, security, load)
│   └── unit/
│       ├── env-validation.test.ts     # Vitest unit tests for Zod env schema
│       └── health.test.ts             # Vitest unit tests for health probes
├── docs/
│   ├── PROJECT_STATUS.md              # Sequential prompt tracker (Prompts 001–168)
│   ├── development/                   # Prompt 019 developer setup & environment docs
│   ├── product/                       # Prompts 001, 006, 008
│   ├── research/                      # Prompts 002–005
│   ├── requirements/                  # Prompts 007, 009
│   ├── architecture/                  # Prompts 010–014 + ADR-001..013
│   ├── security/                      # Prompt 015
│   └── design/                        # Prompts 016–018
├── public/                            # Static public assets
├── .env.example                       # Complete secret-free env template
├── .gitignore                         # Excludes secrets, build outputs, logs, volumes, IaC state
├── .editorconfig                      # Shared editor formatting rules
├── .nvmrc                             # Target Node.js LTS major (26)
├── .prettierrc.json / .prettierignore # Prettier formatting config
├── tsconfig.json                      # Root TS config (starter + path aliases)
├── tsconfig.strict.json               # Strict TS check for server, scripts, packages, tests
├── vitest.config.ts                   # Vitest unit test runner config
├── vite.config.ts                     # Preserved Vite 8 config
├── metadata.json                      # AI Studio app metadata
└── README.md                          # Developer quick start
```

## Path Aliases (`tsconfig.json` & `vitest.config.ts`)

- `@/*` → `./*`
- `@server/*` → `./server/*`
- `@packages/*` → `./packages/*`
