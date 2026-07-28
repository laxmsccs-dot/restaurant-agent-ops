# Architecture — Restaurant Agent Ops

## Why each folder exists

| Path | Purpose | Benefit |
|------|---------|---------|
| `src/pages/` | Full screens (Menu, Orders, Chat) | One job per route |
| `src/components/` | Reusable UI | Less copy-paste |
| `src/services/` | Firestore / API calls | UI stays thin |
| `src/agents/` | AI specialist logic | Add agents without rewrite |
| `src/config/` | Firebase / env wiring | Secrets & config in one place |
| `docs/` | Learning notes | You remember *why*, not only *what* |
| `.github/workflows/` | CI (Day 6) | Auto build on push |

## Request flow (from Day 4)

```text
Waiter types in Chat
  → Orchestrator decides intent
    → Menu Agent (questions) OR Order Agent (place order) OR Insights Agent (reports)
      → Firestore
        → Reply shown in UI / Orders board updates
```

## What stays stable as we enhance

- Agent boundaries
- Menu + Orders collections
- Server-side LLM calls (from Day 2+)
- Deploy pipeline (Day 6)

New features = new agent or new page on this skeleton.
