# Pravāha (प्रवाह) — Where Work Flows

> **Live Deployment:** [pravaha-management-system.onrender.com](https://pravaha-management-system.onrender.com/) *(first load ~40s on Render free tier)*  
> **Product**: Pravāha — from Sanskrit, meaning *"flow"* or *"current"*  
> **Tagline**: *"Where work flows."*  
> **Author & Engineer**: Unnati Gaur — SDE · Fullstack Developer · AI Engineer · Forward Deployed Engineer (FDE)  
> **Class of Invention**: Role-based organizational workflow and operations portal  

---

## 1. Executive Summary

**Pravāha** is an enterprise-grade role-based operations and workflow portal designed to eliminate chaotic task-chasing and replace it with a calm, purposeful operational current.

Built with a **generic, data-driven Workflow Engine** as its architectural spine, Pravāha unifies three critical operational domains under a single authorization layer:
1. **Task Management (P0)**: State machine (`DRAFT → ASSIGNED → IN_PROGRESS → SUBMITTED → COMPLETED | CANCELLED`) with two-way assignment tracking (**"Assigned By → To"**) and computed overdue metrics.
2. **Leaves & Permits (P1)**: Atomic balance accounting, date exclusion prevention, and multi-tier approval.
3. **Issues & Blocks (P2)**: Operational, environmental, and resource blockers linked directly to tasks with manager escalation.

---

## 2. Shared Documents & Team Knowledge Base

Pravāha replaces raw spreadsheet CSV dumps with an integrated **Team Knowledge & Document Sharing Hub** (`/api/documents`):
- **Document Scopes**: Organization-wide, Department-scoped, or Private drafts.
- **Categorization**: SOPs & Policies, Engineering Handbooks, Technical Specifications, Project Templates, and Incident Reports.
- **Interactive Reader**: View and publish documents directly within the dashboard.

---

## 3. Four-Layer Security Architecture & Honest Gap

Pravāha enforces defense-in-depth across 4 distinct boundaries:

| Layer | Implementation | Threat Mitigated | Status |
|---|---|---|---|
| **1. Authentication** | JWT (HS256) + Hashed Refresh Token rotation in httpOnly cookie | Session hijacking, credential stuffing | ✅ Active |
| **2. Route Authorization** | Role Guards (`Admin`, `Manager`, `Staff`, `Viewer`) | Broken access control | ✅ Active |
| **3. Object Policy** | Server-side validation of record ownership and departmental scope | **BOLA / IDOR** (OWASP API #1) | ✅ Active |
| **4. Database RLS** | PostgreSQL Row-Level Security backstop (`app.user_id`, `app.department_id`) | Cross-tenant data leakage | 🔄 Deferred to Postgres migration |

---

## 4. Running Pravāha Locally

### Prerequisites
- Node.js >= 18
- npm

### 1. Start Backend API
```powershell
cd backend
npm install
npm test      # Runs complete 10-step integration suite
npm start     # Starts API on http://localhost:5000
```

### 2. Start Frontend UI
```powershell
cd frontend
npm install
npm run dev   # Opens dashboard on http://localhost:5173
```

---

## 5. Demo Access & Deployment

- **Live App**: [`pravaha-management-system.onrender.com`](https://pravaha-management-system.onrender.com/)
- **Interactive Demo**: Use the **1-click Demo Sign-In** cards on the login screen (`Admin`, `Manager`, `Staff`) or configure `DEMO_SEED_PASSWORD` in your `.env` (see `.env.example`).
- **Environment Setup**: Copy `backend/.env.example` to `backend/.env` and set strong random `JWT_SECRET` and `REFRESH_TOKEN_SECRET` values before production deployment.
