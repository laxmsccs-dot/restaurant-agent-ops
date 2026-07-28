# Restaurant Agent Ops

Multi-agent restaurant operations assistant — a learning project with cloud, DevOps, and AI agent architecture.

**No SMS / DLT / payment KYC required.**

---

## Week 1 learning map (what you learn each day)

| Day | What we build | What you learn | Why it matters |
|-----|---------------|----------------|----------------|
| **1** | Project scaffold, folders, Git, README, empty UI shell, env template | Project structure, Vite+React, cloud-ready layout, version control | Strong base → less rework later |
| **2** | Menu CRUD + **Menu Agent** | Firestore data model, server vs client, first specialist agent | Real data + AI reading your menu |
| **3** | Orders + **Order Agent** | Order lifecycle, writing to DB via agent tools | Core business flow (take order) |
| **4** | **Orchestrator** (one chat that routes) | Multi-agent routing, when to call which agent | Industry agent pattern |
| **5** | Order board UI + **Insights Agent** | Roles (owner/staff), dashboards, aggregation | Owner-facing business value |
| **6** | GitHub Actions CI/CD + deploy | DevOps: build → test → deploy on push | Cloud delivery, not just local demo |
| **7** | Polish, error handling, architecture docs, demo script | How to explain the system E2E | Interview / portfolio ready |

---

## Business roles (Week 1)

| Role | Access |
|------|--------|
| **Owner** | Menu edit, all orders, insights, chat |
| **Waiter / Staff** | View menu, create orders, update status, chat |
| **Kitchen** | View active orders, update status |
| **Customer** | Not in app (waiter captures order) |

---

## Architecture (Week 1 target)

```text
Browser (React)
    → API / Cloud Functions
        → Orchestrator Agent
            → Menu Agent      → Firestore (menu)
            → Order Agent     → Firestore (orders)
            → Insights Agent  → Firestore (aggregates)
```

---

## Day 5 status

Order board, Insights Agent, and role switcher (Owner / Staff / Kitchen) are in.

### Run locally

```bash
cd "C:\Users\Lakshmanan Selvaraj\restaurant-agent-ops"
npm install
npm.cmd run dev:all
```

- App: http://localhost:5173 → switch **Role** in header → **Orders** board / **Insights**
- API: `/api/orchestrator`, `/api/menu-agent`, `/api/order-agent`, `/api/insights-agent`

### Roles (learning)

| Role | Menu edit | Create orders | Board status | Insights |
|------|-----------|---------------|--------------|----------|
| Owner | ✓ | ✓ | ✓ | ✓ |
| Staff | view | ✓ | ✓ | ✗ |
| Kitchen | ✗ | ✗ | ✓ | ✗ |

Next: Day 6 — GitHub Actions CI/CD + deploy.

---

## Future enhancement (low rework)

Same skeleton supports later: inventory agent, QR customer ordering, payments, multi-restaurant, WhatsApp channel — as new modules, not a rewrite.
