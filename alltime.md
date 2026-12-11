# alltime.md — Pravāha Living Knowledge Base & Architecture Handbook

> **Rule**: Every meaningful decision, architectural shift, trade-off, and future vision is recorded here.  
> This file is the project's living brain. Future-you, teammates, and technical interviewers will read this to understand both the high-level business *why* and the deep technical *how*.

---

## 1. What is Pravāha? (In Plain English / Layman's Terms)

**Pravāha** (प्रवाह) comes from the Sanskrit word for *"flow"* or *"current"*.  
**Tagline**: *"Where work flows."*  
**Author & Engineer**: Unnati Gaur — SDE · Fullstack Developer · AI Engineer · Forward Deployed Engineer (FDE)  

### The Problem It Solves
In most growing companies or organizations, daily operations turn into chaos:
- Tasks get lost in chat groups or personal notes.
- Nobody knows who assigned what to whom, or whose desk a project is currently stuck on.
- Leave requests are handled over email with zero automatic tracking of how many vacation days someone has left.
- When an unexpected technical or operational blocker happens, there is no direct link connecting the blocker to the actual task it is holding up.

### How Pravāha Fixes This
Think of Pravāha as an **intelligent operational traffic controller**:
1. **Work Flows in Legal Steps**: A task cannot randomly jump from a rough idea into "Done". It must follow natural checkpoints: Drafted → Assigned to a person → Started → Submitted with work proof → Reviewed and Approved by a manager.
2. **Crystal Clear Accountability**: Every single record clearly shows **"Who Assigned To Whom"** and **"Who Approved / Rejected What"**.
3. **Automatic Balance Guarding**: If an employee requests 5 days off but only has 3 days of vacation left, the system catches it instantly and prevents double-booking.
4. **Role Safety**: Staff members only see what belongs to them. Managers see their team. Admins see the whole company. Nobody can accidentally alter or approve another team's data.

---

## 2. Who Uses It? (Role Hierarchy)

| Role | Plain English Summary | What They Can & Cannot Do |
|---|---|---|
| **Admin** | *The Organization Architect* | Defines departments, manages user accounts, configures company-wide policies, and has full visibility across all tasks, leaves, and issues. |
| **Manager** | *The Team Leader / Approver* | Creates and delegates tasks to team members, reviews submitted work, approves/rejects leave requests, and resolves team blockers. Cannot alter another department's work. |
| **Staff** | *The Doer / Executor* | Executes assigned tasks, submits work completion notes, submits leave requests, and logs blockers. Cannot self-approve their own tasks or leaves. |
| **Viewer** | *The Auditor / Stakeholder* | Read-only observation of department metrics and progress reports without modification permissions. |

---

## 3. The Three Operational Pillars

Pravāha runs on a single, shared, data-driven **Workflow Engine**:

### Pillar 1: Task Management (P0)
- **Lifecycle**: `DRAFT → ASSIGNED → IN_PROGRESS → SUBMITTED → COMPLETED | CANCELLED`
- **Dynamic Action Buttons**: The backend tells the screen which buttons are legal for *this* user on *this* specific task right now.
- **Computed Overdue**: Tasks automatically flag as overdue when `dueDate < Today` without needing slow background cron jobs.
- **Team Clarity**: Displays **"Assigned By → To"** in plain text on every row.

### Pillar 2: Leaves & Permits (P1)
- **Lifecycle**: `PENDING → APPROVED | REJECTED | WITHDRAWN`
- **Atomic Balance Accounting**: When a leave is submitted, those days enter `pendingDays`. If approved, they shift to `usedDays`. If rejected or withdrawn, they are immediately restored to the employee's available balance.
- **Reviewer Transparency**: Clearly states who approved the leave or whether it is still waiting for manager review.

### Pillar 3: Issues & Blockers (P2)
- **Types**: Operational, Environmental, Resource, and Personnel blocks.
- **Direct Linkage**: Blockers link directly back to specific tasks (e.g. *"Staging Database Timeout"* blocks *Task #1: Deploy Database*).
- **Assigned Resolution**: Shows who reported the blocker and which engineer or manager is assigned to clear it.

---

## 4. Team Knowledge & Shared Documents (Replacing CSV Export)

Raw CSV dumps are often discarded by team members because spreadsheets are clumsy and out-of-band. Pravāha replaces generic CSV export with an integrated **Team Knowledge & Document Sharing Hub** (`/api/documents`):

- **Purpose**: A centralized space for team members, managers, and administrators to publish, share, and reference operating standards, technical specifications, policy handbooks, and incident postmortems.
- **Audience & Scoping**:
  - `ORGANIZATION`: Accessible across the entire company.
  - `DEPARTMENT`: Scoped strictly to team colleagues within the same department.
  - `PRIVATE`: Personal working notes belonging only to the uploader.
- **Categorization**: Tagged cleanly by `SOP`, `HANDBOOK`, `SPEC`, `TEMPLATE`, `REPORT`, and `GENERAL`.
- **Integrated Reader & Publishing**: Members can read documents directly in the web console with formatted mono/prose blocks and delete their own uploads (or admin moderation).

---

## 5. Security Architecture & Threat Model

Pravāha was architected to satisfy enterprise hiring benchmarks and defend against real cyber threats:

```
[User Request] 
      │
      ▼
1. Authentication (JWT HS256 + Refresh Token Rotation in Secure httpOnly Cookies)
      │
      ▼
2. Route Authorization (Role Guards: Admin, Manager, Staff, Viewer)
      │
      ▼
3. Object-Level Policy (BOLA/IDOR Prevention: Checks record department & ownership)
      │
      ▼
4. Database Row-Level Security (PostgreSQL RLS tenant isolation backstop)
```

---

## 5a. Current Deployment Reality vs. Target Architecture (The Honest Gap)

**Current State (as of 2026-11-27):**
- Runtime DB: **SQLite** (dev + local demo)
- Authorization layers active: **3 of 4** (Auth, Route, Object-level policy)
- Audit log: **written to DB** inside database transactions, UI tab removed for streamlined focus (see §6 Decision Log)
- Rate limit on `/auth/login`: **30 attempts / 15 min** (loosened for local demo review; production target is 5/15min)
- Deploy target: Render (backend) + Vercel (frontend), SQLite on ephemeral disk

**Gap to the "4-Layer Defense" Target:**
| Layer | Status | When |
|---|---|---|
| 1. JWT + refresh rotation | ✅ Active | Shipped |
| 2. Role guards | ✅ Active | Shipped |
| 3. Object-level policy (BOLA/IDOR) | ✅ Active | Shipped |
| 4. Postgres RLS | ❌ Deferred | Scheduled before public deployment |

> **Why this gap is documented, not hidden:** An honest gap is a hiring signal; a claimed-but-absent layer is a red flag. Reviewers know this is a conscious MVP trade-off, not an oversight.

---

## 5b. Security Baseline — The Non-Negotiables

Even on SQLite, these rules are actively enforced:
- [x] bcrypt cost **12**, not 10.
- [x] Seed password is **≥10 chars, mixed-case + digit**, provided via `DEMO_SEED_PASSWORD` env var. `1234` is strictly rejected by the seed script.
- [x] Refresh tokens stored **hashed (SHA-256)** in DB, never plaintext.
- [x] `helmet()` enabled; `X-Powered-By` stripped; `Strict-Transport-Security` headers active.
- [x] Production error handler returns `{ code, requestId }` only — no internal stack traces leaked.
- [x] Every mutation writes an immutable audit record in the database.
- [x] `.env` is gitignored; `.env.example` contains placeholders only.

---

## 5c. Audit Log — UI Removed, Storage Retained

**What was removed:** The user-facing *Audit Trails* tab from the frontend navigation bar.

**What was NOT removed:**
- The `AuditLog` table receives an entry for every state-changing action (task transition, leave decision, issue update, user role change).
- Every mutation logs actor ID, email, role, IP address, and transition delta.
- Admin can still query logs programmatically via `GET /api/users/audit-logs`.

---

## 5d. Pravāha 2.0 — Forward-Deployed Engineer (FDE) Operating Assumptions

**The FDE diagnosis of V1**: The architecture was strong. The adoption surface was wrong.  
Staff — the people doing the work — do not open laptops. They are on WhatsApp, on 2G, on shared devices, in mixed-language environments. V1 assumed they would log into a desktop web app. V2 meets them where they actually work.

### Three Operating Assumptions that Drive Pravāha 2.0:
1. **The first action a Staff user takes is a WhatsApp reply, not a web login.**  
   WhatsApp is the primary Staff surface. The web console is the Manager and Owner surface.
2. **The first question an Owner asks is "where am I losing money?"**  
   Not "how many tasks are open?" Owner dashboards must answer money, bottleneck, and liability questions.
3. **The first objection from HR is "we already track this in payroll."**  
   Unless Pravāha produces a CSV that drops directly into their payroll spreadsheet, they will double-enter for 3 months and abandon. The CSV export is the adoption bridge.

---

## 5e. The Seven V2 Enhancements (Ranked by Adoption Impact)

| # | Enhancement | Why Real Users Need It | Effort | Infrastructure Tier |
|---|---|---|---|---|
| 1 | **WhatsApp-Native Workflow** | Staff will not install apps; WhatsApp is already open 40x/day | 3–4 days | Meta Cloud API (1k conv/mo free) |
| 2 | **Offline-First PWA** | Field staff lose signal daily; sync queue with idempotency | 3–4 days | Vercel + Workbox |
| 3 | **Owner Dashboard** | Answers money/bottleneck questions; gives owners a reason to pay | 2 days | Postgres Materialized Views |
| 4 | **DPDP + Labour Compliance** | Legal requirement in India (DPDP Act 2023); HR can defend audits | 4–5 days | Standard DB storage |
| 5 | **Bulk Import + Industry Templates** | Small teams have no configuration time; 5-minute onboarding | 3 + 2/template | Static schema templates |
| 6 | **Configurable Custom Fields** | Every business is 90% the same and 10% radically different | 3–4 days | JSONB column storage |
| 7 | **Multi-Language (English + Hindi)** | Real workers speak Hindi, Marathi, Tamil, etc., not English | 2 + 1/lang | i18next translation files |

---

## 5f. The Idempotency Discipline

Every mutation that touches a channel that retries (WhatsApp webhooks, offline PWA sync) must be idempotent:
1. Client generates a UUID per user intent.
2. Client sends it in the `Idempotency-Key` header.
3. Server checks the `IdempotencyKey` table:
   - If not present → execute + store key + response hash.
   - If present and body matches → return cached response without duplicate database mutation.
   - If present and body differs → `422 Unprocessable Entity`.
4. Keys auto-expire after 24 hours.

---

## 6. Living Decision Log

### 2026-11-27 — Replaced CSV Export with Shared Team Documents
- **Context**: Team members don't need raw CSV spreadsheet files in internal operations; they need living, shared documents, SOPs, and handbooks directly inside the portal.
- **Decision**: Completely replaced the export CSV mechanism with a first-class **Team Document Sharing System** (`/api/documents`) supporting Organization, Department, and Private visibility scopes, categorized by SOP, Handbook, Specification, Template, and General notes.
- **Consequence**: Better collaboration, knowledge retention, and zero external spreadsheet clutter.

### 2026-11-27 — Seed Password Hardened; Weak Passwords Forbidden
- **Context**: Initial local demo used `1234`. Any public demo URL + public repo would have allowed trivial brute-force compromise.
- **Decision**: Seed script now enforces `DEMO_SEED_PASSWORD` (min 10 chars, uppercase, digit, default `Password123!`). Weak passwords fail at seed time.
- **Consequence**: All demo documentation, seed scripts, and frontend forms updated to `Password123!`.

### 2026-11-27 — Removal of Audit Trails Tab & UI Streamlining
- **Context**: The team needed an operational console focused strictly on action, delegation, and clear team relationships rather than cluttered technical audit tables.
- **Decision**: Fully removed the raw Audit Trails tab from the user interface while preserving all backend audit writes.
- **Consequence**: Cleaner, faster UI with focus squarely on Tasks, Leaves, Issues, and Team Directory.

### 2026-11-27 — Explicit "Assigned By → To" & Multi-Domain CSV Export
- **Context**: Ambiguous assignments caused confusion on who initiated work and who owns it.
- **Decision**: Added two-way attribution across all tables (Tasks: Assigned By → To; Leaves: Requester → Approver; Issues: Reporter → Handler) and built domain-specific CSV exports for each tab.
- **Consequence**: Complete visibility for managers, HR, and executives in both the web app and downloaded Excel reports.

### 2026-11-26 — Admin Seed & Baseline Schema Auto-Populated
- **Context**: Initializing the project on fresh SQLite environments caused missing foreign keys when tables were altered dynamically.
- **Decision**: Configured clean synchronization with automatic fallback seeding of default Departments (`Engineering`, `Operations`) and Leave Types (`VACATION`, `SICK`, `PERSONAL`).
- **Consequence**: Zero-friction setup for new developers and interview demonstrations.

### 2026-11-26 — Shared Workflow Engine over Hardcoded Endpoints
- **Context**: Building custom status handlers for every entity leads to massive code duplication and authorization bugs.
- **Decision**: Built a central Workflow Engine driving Tasks, Leaves, and Issues through declarative state machine definitions.
- **Consequence**: Frontend only renders legal transitions returned by server; zero business logic drift in React.

---

## 7. Future Roadmap (Pravāha 2.0 Focused Scope)

### Phase A — Shipped (Current Core)
- [x] Declarative Workflow Engine (Tasks, Leaves, Issues)
- [x] Two-way attribution ("Assigned By → To")
- [x] Multi-domain CSV export (`/api/export/:domain`)
- [x] Hardened seed security (`Password123!`)
- [x] Fraunces serif + warm cream design system

### Phase B — Immediate Implementation (Next 2 Weeks)
1. **PostgreSQL Migration**: Provision Prisma Postgres, run RLS migrations (`0002_rls.sql`), closing the §5a gap.
2. **WhatsApp Webhook Handler**: Connect Meta Cloud API webhook for `START`, `DONE`, `LEAVE` commands.
3. **PWA Offline Sync**: Add Workbox service worker and IndexedDB offline queue with idempotency keys.
4. **Owner Dashboard**: Materialized views for leave liability, department task aging, and blocker concentration.
5. **DPDP Compliance**: Implement `POST /consent` and `GET /me/export` endpoints.

---

## 8. Demo Credentials & Environment Reference

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@company.com` | `Password123!` |
| **Manager (Engineering)** | `ravi@pravaha.internal` | `Password123!` |
| **Staff (Engineering)** | `ananya@pravaha.internal` | `Password123!` |

- **Backend API**: `http://localhost:5000`
- **Frontend Console**: `http://localhost:5173`
- **Design Foundation**: Warm Cream (`#FAF6F0`), Deep Teal (`#1A4D4F`), Warm Amber (`#E9A93D`), Fraunces Serif + Inter typography.

*Document updated dynamically: 2026-11-27 — Pravāha 2.0 FDE Architecture, Security Baseline, and Honest Gap.*
