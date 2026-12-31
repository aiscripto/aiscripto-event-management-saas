# PROMPT 016 — Navigation Maps (Mermaid Architecture Diagrams)

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-016-NAVIGATION-MAP` |
| **Prompt Number** | `PROMPT 016` |
| **Prompt Title** | UI/UX Information Architecture — Navigation Maps |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Document Version** | `1.0.0` (Authoritative Navigation Flow Specification) |
| **Date** | `2026-12-30` |
| **Companion Deliverables** | [`docs/design/16_INFORMATION_ARCHITECTURE.md`](./16_INFORMATION_ARCHITECTURE.md), [`docs/design/16_SCREEN_INVENTORY.md`](./16_SCREEN_INVENTORY.md) |
| **Upstream Dependencies** | `DOC-008` (`UJ-01`–`19`, `PER-01`–`16`), `DOC-011`, `DOC-012`, `DOC-014`, `DOC-015` |
| **Implementation Status** | **SPECIFICATION ONLY — `0` routes coded; zero starter application files modified** |

---

## Diagram Index
1. **Public Navigation Map** (`SRF-PUB` — Marketing, Event Microsites, Form Runtime, Checkout, E-Sign & Preferences)
2. **Application Navigation Map** (Auth, Onboarding, Role-Based Routing & Cross-Surface Transitions)
3. **Organization Navigation Map** (`SRF-ORG` — Multi-Org/Workspace Switcher, Domains, Finance, Billing & Settings)
4. **Event Management Navigation Map** (`SRF-ORG` + `SRF-PWA-STF` — Creation to Check-In & Analytics)
5. **Form Builder Navigation Map** (`SRF-ORG` — Studio Workbench, Preview, Publish & Submissions)
6. **Platform Administration Navigation Map** (`SRF-ADM` — Isolated Control Plane & Ticket-Gated Impersonation)
7. **Supplemental: Workflow & AI Navigation Map** (`SRF-ORG` — DAG Studio, DLQ, 8 AI Assistants & `⌘J` Sidecar)
8. **Supplemental: Mobile PWAs & Developer Portal Map** (`SRF-PWA-ATT`, `SRF-PWA-STF`, `SRF-DEV`)

---

## 1. Public Navigation Map (`SRF-PUB`)

```mermaid
flowchart TD
    Visitor([Anonymous Visitor / Attendee]) --> Entry{Entry URL}

    Entry -->|"www.platform"| MktHome["SCR-PUB-01\nMarketing Home (/)"]
    Entry -->|"custom domain / e/:slug"| EvtSite["SCR-PUB-05\nEvent Microsite (/e/:slug)"]
    Entry -->|"forms.platform / f/:slug"| FormClassic["SCR-PUB-07 / 08\nForm Renderer\n(Classic or Conversational)"]
    Entry -->|"s/:slug · poll/:slug · q/:slug"| Survey["SCR-PUB-09\nSurvey / Live Poll / Quiz"]
    Entry -->|"sign/:token"| ESign["SCR-PUB-13\nPublic E-Signature View"]
    Entry -->|"preferences/:token"| Prefs["SCR-PUB-15\nConsent & Unsubscribe"]

    MktHome --> Product["SCR-PUB-02\nProduct & Solutions"]
    MktHome --> Enterprise["SCR-PUB-04\nEnterprise / Security / Legal"]
    MktHome --> Pricing["SCR-PUB-03\nPricing & Calculator"]
    MktHome --> DevDocs["SCR-DEV-01\nDeveloper Docs"]
    MktHome --> Login["SCR-AUTH-01\nSign In (/auth/login)"]
    MktHome --> Signup["SCR-AUTH-02\nStart Free (/auth/signup)"]
    Pricing --> Signup

    EvtSite --> Agenda["SCR-PUB-06\nAgenda & Speakers"]
    EvtSite -->|"Tickets Available"| Checkout["SCR-PUB-10\nCheckout & Registration\n(15m Atomic Hold)"]
    EvtSite -->|"Sold Out"| Waitlist["SCR-PUB-11\nWaitlist Signup / Claim"]
    EvtSite -->|"Ask AI Bot"| SupportBot["SCR-MAT-04\nRAG Support Widget\n(PUBLIC_EVENT KB only)"]
    Waitlist -->|"Claim Token Valid"| Checkout

    Checkout -->|"Inline Waiver"| ESign
    Checkout -->|"Payment Settled / Free"| Confirm["SCR-PUB-12\nOrder Confirmation & QR"]
    Confirm -->|"Save Pass"| AttWallet["SCR-MAT-01\nAttendee QR Wallet"]
    Confirm -->|"Manage Ticket"| Transfer["SCR-PUB-14\nTransfer / Cancel Ticket"]
```

---

## 2. Application Navigation Map (Auth, Onboarding & Role-Based Routing)

```mermaid
flowchart TD
    Start([User Hits App / Deep Link]) --> Authed{Valid Session?}

    Authed -->|No| Login["SCR-AUTH-01\nUnified Sign-In\n(Email Discovery)"]
    Login -->|"New User"| Signup["SCR-AUTH-02\nCreate Account"]
    Login -->|"Forgot Password"| Reset["SCR-AUTH-05\nPassword Recovery"]
    Login -->|"Invite URL"| Invite["SCR-AUTH-06\nAccept Invite (/invite/:token)"]
    Login -->|"Enterprise Domain"| SSO["External SAML 2.0 /\nOIDC IdP"]
    Signup --> Verify["SCR-AUTH-03\nVerify Email"]
    SSO --> MfaCheck
    Login -->|"Password / Google"| MfaCheck{MFA Required /\nEnrolled?}
    Verify --> OnbCheck{Has Pending\nInvite?}

    MfaCheck -->|Yes| MFA["SCR-AUTH-04\nMFA Challenge\n(TOTP / WebAuthn / Recovery)"]
    MfaCheck -->|No| RoleRoute
    MFA --> RoleRoute

    OnbCheck -->|Yes| Invite
    OnbCheck -->|No| Onb1["SCR-ONB-01\nOrg Profile & Slug"]
    Onb1 --> Onb2["SCR-ONB-02\nWorkspace & Goals"]
    Onb2 --> Onb3["SCR-ONB-03\nPlan / Trial Select"]
    Onb3 --> Onb4["SCR-ONB-04\nAtomic Provisioning"]
    Onb4 --> OrgHome["SCR-DSH-01\nWorkspace Home"]
    Invite --> RoleRoute

    Authed -->|Yes| RoleRoute{Effective Role &\nSurface Guard}
    RoleRoute -->|"Multi-Org User"| Picker["SCR-AUTH-07\nTenant / Workspace Picker"]
    Picker --> OrgHome

    RoleRoute -->|"PER-01/02 (WebAuthn+IP)"| AdminApp["SRF-ADM\nPlatform Control Plane\n(admin.<domain>)"]
    RoleRoute -->|"PER-03..07, 09..12, 15"| OrgHome
    RoleRoute -->|"PER-08 Event Staff"| StaffPWA["SRF-PWA-STF\nStaff Check-In HUD\n(checkin.<domain>)"]
    RoleRoute -->|"PER-13 Attendee Only"| AttPWA["SRF-PWA-ATT\nAttendee Wallet PWA\n(m.<domain>)"]
    RoleRoute -->|"PER-14 External Collab"| Shared["SCR-DSH-06\nShared With Me (/shared)"]
    RoleRoute -->|"PER-16 Developer"| DevPortal["SRF-DEV\nDeveloper Portal"]

    RoleRoute -->|"Tenant Suspended"| Suspended["SCR-SYS-01\n/suspended (ERR-008)"]
    RoleRoute -->|"Unauthorized Route"| Forbidden["SCR-SYS-01\n/403 (ERR-006)"]
```

---

## 3. Organization Navigation Map (`SRF-ORG`)

```mermaid
flowchart LR
    TopBar["Top Context Bar (52px)\nOrg/WS Switcher · ⌘K Palette · ⌘J AI · Bell · Profile"]
    Banner["Lifecycle / Quota Banner Slot\n(≥80% · PAST_DUE_GRACE · SCHEDULED_DELETION)"]

    TopBar --> Banner
    TopBar --> Cmd["SCR-DSH-05\n⌘K Command Palette"]
    TopBar --> Bell["SCR-DSH-04\nNotifications Drawer"]
    TopBar --> AISide["SCR-AI-02\n⌘J Contextual AI Sidecar"]
    TopBar --> Personal["Personal Account\n(/account/*)"]

    Personal --> AccProf["SCR-ACC-01\nProfile & Notif Prefs"]
    Personal --> AccSec["SCR-ACC-02\nSecurity, MFA & Sessions"]

    Banner --> Rail["Primary Domain Rail (236px / 60px)"]

    Rail --> Home["SCR-DSH-01 / 02\nHome & Org Overview"]
    Rail --> Approvals["SCR-DSH-03\nApprovals Inbox"]
    Rail --> Events["Events · Tickets ·\nAttendees · Websites"]
    Rail --> Forms["Forms · Surveys ·\nSubmissions · Docs"]
    Rail --> Auto["Workflows · DLQ ·\nAI Workspace"]
    Rail --> CRM["CRM Contacts ·\nSegments · Campaigns"]
    Rail --> Analytics["Analytics · Reports ·\nExports & Digests"]

    Rail --> Finance["Finance (/o/:slug/finance)"]
    Finance --> Fin1["SCR-FIN-01 Overview & Gateways"]
    Finance --> Fin2["SCR-FIN-02 Transactions & Refunds"]
    Finance --> Fin3["SCR-FIN-03 Invoices, Tax & Ledger"]

    Rail --> Integ["Integrations (/o/:slug/integrations)"]
    Integ --> Int1["SCR-INT-01 Marketplace & OAuth"]
    Integ --> Int2["SCR-INT-02 Webhooks Manager"]
    Integ --> DevLink["↗ SRF-DEV Developer Portal"]

    Rail --> Billing["Billing (/o/:slug/billing)"]
    Billing --> Bil1["SCR-BIL-01 Plan & Subscription"]
    Billing --> Bil2["SCR-BIL-02 Usage & Soft-Grace"]
    Billing --> Bil3["SCR-BIL-03 Invoices & Methods"]

    Rail --> Settings["Org Settings (/o/:slug/settings)"]
    Settings --> Set1["SCR-SET-01 Profile, Brand & Domains"]
    Settings --> Set2["SCR-SET-02 Depts & Workspaces Tree"]
    Settings --> Set3["SCR-SET-03 Members & Seats"]
    Settings --> Set4["SCR-SET-04 Invitations (Single/CSV)"]
    Settings --> Set5["SCR-SET-05 Roles & Matrix (BR-009)"]
    Settings --> Set6["SCR-SET-06 SSO, MFA & IP Policy"]
    Settings --> Set7["SCR-SET-07 Privacy, Retention & DSR"]
    Settings --> Set8["SCR-SET-08 Immutable Audit Logs"]
    Settings --> Set9["SCR-SET-09 Danger Zone (Owner Only)"]
    Settings --> AIGov["SCR-AI-04/05 AI Prompts & Guardrails"]
```

---

## 4. Event Management Navigation Map (`SRF-ORG` + `SRF-PWA-STF`)

```mermaid
flowchart TD
    EvHub["SCR-EVT-01\nEvents Hub\n(List / Grid / Calendar)"] --> EvTpl["SCR-EVT-02\nTemplates & Categories"]
    EvHub --> EvNew["SCR-EVT-03\nCreate Event Wizard\n(Blank / Template / AI Draft)"]
    EvTpl --> EvNew
    EvNew --> EvShell["Sticky Event Context Header & Tabs\n(/w/:wsId/events/:eventId/*)"]

    EvHub -->|"Select Event"| EvShell

    EvShell --> Tab1["SCR-EVT-04\nOverview & Readiness"]
    EvShell --> Tab2["SCR-EVT-05\nAgenda & Sessions"]
    EvShell --> Tab3["SCR-EVT-06\nSpeakers & Venue"]
    EvShell --> Tab4["SCR-EVT-07\nTickets, Pricing & Promos"]
    EvShell --> Tab5["SCR-EVT-09\nRegistration Form Link"]
    EvShell --> Tab6["SCR-EVT-10\nWebsite & Custom Domain"]
    EvShell --> Tab7["SCR-EVT-12\nAttendees Roster"]
    EvShell --> Tab8["SCR-EVT-14\nCheck-In Prep & Badges"]
    EvShell --> Tab9["SCR-EVT-15\nEvent Analytics"]
    EvShell --> Tab10["SCR-EVT-16\nTeam & Settings"]

    Tab4 --> Waitlist["SCR-EVT-08\nWaitlist Manager"]
    Tab5 -->|"Edit Form"| FormStudio["SCR-FRM-02\nForm Studio"]
    Tab6 -->|"Open Editor"| SiteStudio["SCR-EVT-11\nWebsite Block Studio"]
    Tab7 -->|"Click Row"| Att360["SCR-EVT-13\nAttendee 360° Drawer"]
    Tab8 -->|"Launch Scanner"| StaffScan["SCR-MST-01\nStaff QR Scanner HUD"]
    Tab1 -->|"Click Publish"| PrePub["Pre-Publish Readiness Drawer\n(Checklist · Preview · Approval Gate)"]
    PrePub -->|"Approved / Published"| LiveSite["SCR-PUB-05\nLive Event Microsite"]
```

---

## 5. Form Builder Navigation Map (`SRF-ORG` — Full-Viewport Studio)

```mermaid
flowchart TD
    FormsHub["SCR-FRM-01\nForms Hub (/w/:wsId/forms)"] -->|"New / Edit"| StudioBar["Unified Form Studio Bar (52px)\n← Forms · Title · Classic|Conv · Autosave · WCAG · Preview · Publish"]

    StudioBar --> Build["SCR-FRM-02\nBuild Canvas\n(Library + DnD Canvas + Inspector)"]
    StudioBar --> Logic["SCR-FRM-03\nLogic & Math\n(Rules + Formulas + Graph)"]
    StudioBar --> Design["SCR-FRM-04\nDesign & Theme\n(Brand Kit + WCAG Checker)"]
    StudioBar --> Settings["SCR-FRM-07\nForm Settings\n(Caps · Prefill · CRM Map)"]
    StudioBar --> Publish["SCR-FRM-06\nPublish & Versions\n(Diff · Rollback · Embed · QR)"]

    StudioBar -->|"Preview (dry-run)"| Preview["SCR-FRM-05\nMulti-Viewport Preview\n(Desktop / Tablet / Mobile)"]
    StudioBar -->|"⌘J Copilot"| AIForm["SCR-AI-02\nAI Form Gen / Optimizer\n(Apply as Draft)"]
    StudioBar -->|"Submissions Tab"| Subs["SCR-FRM-08\nSubmissions\n(Table / Inbox / Summary)"]

    Build <--> Logic
    Build <--> Design
    Build <--> Settings
    Publish -->|"Immutable Snapshot vN"| LiveForm["SCR-PUB-07 / 08\nPublic Form Renderer"]
    LiveForm -->|"Submit"| Subs

    FormsHub --> Surveys["SCR-SRV-01\nSurveys, Polls & Quizzes"]
    Surveys --> PollLive["SCR-SRV-02\nLive Poll Host Mode"]
    Surveys --> SurvAnl["SCR-SRV-03\nSurvey & Quiz Analytics"]
```

---

## 6. Platform Administration Navigation Map (`SRF-ADM` — Isolated Origin)

```mermaid
flowchart TD
    AdminGate{"Hardware WebAuthn MFA\n+ IP Allowlist Valid?\n(ERR-111)"}
    AdminGate -->|No| Block["403 Hard Block\n+ Security Alert Log"]
    AdminGate -->|Yes| AdminShell["Obsidian Control Plane Shell\n(admin.<domain>)"]

    AdminShell --> Adm1["SCR-ADM-01\nGlobal Overview & KPIs"]
    AdminShell --> Adm2["SCR-ADM-02\nTenants Directory & Health"]
    AdminShell --> Adm3["SCR-ADM-03\nAbuse & Moderation"]
    AdminShell --> Adm4["SCR-ADM-04\nPlans & Entitlements"]
    AdminShell --> Adm5["SCR-ADM-05\nFeature Flags & Config"]
    AdminShell --> Adm6["SCR-ADM-06\nAI Prompts & Provider Ops"]
    AdminShell --> Adm7["SCR-ADM-07\nQueues, DLQ & Incidents"]
    AdminShell --> Adm8["SCR-ADM-08\nSecurity SIEM & Audit"]
    AdminShell --> Adm9["SCR-ADM-09\nObservability, Backup & DR"]
    AdminShell --> Adm10["SCR-ADM-10\nCompliance Evidence"]

    Adm2 -->|"Support Session"| ImpGate{"Valid Support Ticket #\n& Reason? (ERR-112)"}
    ImpGate -->|No| ImpBlock["422 Blocked +\nAudit Event"]
    ImpGate -->|Yes| ImpBar["CRIMSON IMPERSONATION GUARD BAR\nTenant · Ticket # · TTL · [Exit & Revoke]"]
    ImpBar --> TenantView["Scoped Read/Support View\ninside SRF-ORG"]
    TenantView -->|"Exit / TTL Expire"| Adm2
```

---

## 7. Supplemental: Workflow Automation & AI Workspace Navigation Map

```mermaid
flowchart LR
    WflHub["SCR-WFL-01\nWorkflows Directory"] --> WflStudio["SCR-WFL-02\nDAG Studio\n(Triggers · Logic · Approvals · Actions)"]
    WflStudio -->|"Dry-Run / Run History"| WflRuns["SCR-WFL-03\nRuns & Frozen Canvas Replay"]
    WflHub --> WflDLQ["SCR-WFL-04\nDLQ & Bulk Replay"]
    WflRuns -->|"Exhausted Retries"| WflDLQ
    WflStudio -->|"⌘J"| AIWf["SCR-AI-02\nAI Workflow Generator\n(Review Diff → Draft)"]

    AIHub["SCR-AI-01\nAI Assistants Hub\n(8 Specialized Assistants)"] --> AIThread["SCR-AI-02\nStreaming Thread\n+ Draft Review Card"]
    AIHub --> RAG["SCR-AI-03\nKnowledge Base (RAG)\n(PUBLIC_EVENT vs INTERNAL)"]
    AIHub --> Prompts["SCR-AI-04\nPrompt Registry & Evals"]
    AIHub --> AIGov["SCR-AI-05\nUsage, Caps & Guardrails"]
```

---

## 8. Supplemental: Mobile PWAs & Developer Portal Navigation Map

```mermaid
flowchart TD
    subgraph AttendeePWA["Attendee Mobile PWA (m.<domain>) — 5 Bottom Tabs"]
        AT1["SCR-MAT-01\nMy Tickets (QR Wallet)"]
        AT2["SCR-MAT-02\nAgenda & Bookmarks"]
        AT3["SCR-MAT-03\nOrders & Signed Docs"]
        AT4["SCR-MAT-04\nAI Support + Escalate"]
        AT5["SCR-MAT-05\nProfile, Push & DSR"]
        AT1 --- AT2 --- AT3 --- AT4 --- AT5
    end

    subgraph StaffPWA["Staff Check-In HUD (checkin.<domain>) — 4 Thumb Tabs"]
        ST1["SCR-MST-01\nCamera QR Scan\n(GREEN / AMBER / RED)"]
        ST2["SCR-MST-02\nOffline Lookup"]
        ST3["SCR-MST-03\nSession / Gate Switch"]
        ST4["SCR-MST-04\nSync & Conflicts"]
        ST1 --- ST2 --- ST3 --- ST4
    end

    subgraph DevPortal["Developer Portal (developers.<domain>)"]
        DV1["SCR-DEV-01\nOverview & Sandbox Toggle"]
        DV2["SCR-DEV-02\nOpenAPI 3.1 Reference & Try-It"]
        DV3["SCR-DEV-03\nAPI Keys & OAuth Apps"]
        DV4["SCR-DEV-04\nWebhook Debugger & Replay"]
        DV5["SCR-DEV-05\nSDKs, MCP Tools & Changelog"]
        DV1 --> DV2
        DV1 --> DV3
        DV1 --> DV4
        DV1 --> DV5
    end
```
