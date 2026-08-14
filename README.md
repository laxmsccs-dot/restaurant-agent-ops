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

## Day 6 status

CI builds on every push/PR. Deploy to **Firebase Hosting** runs on push to `main` (needs `FIREBASE_SERVICE_ACCOUNT` secret).

### Setup
Follow [`docs/SETUP_DAY6_DEPLOY.md`](docs/SETUP_DAY6_DEPLOY.md)

Expected live URL (after first successful deploy):
- https://restaurant-agent-ops.web.app
- https://restaurant-agent-ops.firebaseapp.com

### Run locally (unchanged)

```bash
npm.cmd run dev:all
```

Next: Day 7 — Polish + demo script.

---

## Future enhancement (low rework)

**Payments (added):** Billing page + Payment Agent track paid/unpaid (cash/UPI/card) on orders — no payment gateway / KYC. Guest pays on a separate QR or cash; staff marks paid in the app. Bills include **5% GST** (CGST 2.5% + SGST 2.5% for Tamil Nadu intra-state).

**Stock (added):** Grocery inventory — purchase (stock in), use/waste (stock out), low-stock alerts, Stock Agent.

Same skeleton supports later: recipes (link menu → stock), staff HR, QR ordering, multi-restaurant, WhatsApp — as new modules, not a rewrite.
