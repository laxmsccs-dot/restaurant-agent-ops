# Day-by-day learning guide

Use this while we build. After each day, you should be able to explain the “why” in your own words.

## Day 1 — Foundation
**Build:** App shell, folders, Git, env example, basic pages.  
**Learn:** Why separate `pages`, `components`, `services`, `agents`.  
**Check:** Can you open the app and explain each top-level folder?

## Day 2 — Menu + Menu Agent
**Build:** Add/edit dishes; ask “what’s vegetarian?”  
**Learn:** Firestore collections; agent that *reads* business data.  
**Check:** Why must the LLM API key stay on the server?

### Day 2 done when
- [ ] You can add / edit / delete a dish on `/menu`
- [ ] Asking “what’s vegetarian?” returns dishes from *your* data
- [ ] You can explain: `VITE_` = browser; `GEMINI_API_KEY` = server only (`server/index.js`)
- [ ] (Optional) Firestore: fill `.env` from Firebase console → storage mode shows `firestore`

## Day 3 — Orders + Order Agent
**Build:** Create order for a table; save to Firestore.  
**Learn:** Agent *writes* data; order statuses.  
**Check:** Trace: chat message → Order Agent → database → UI.

### Day 3 done when
- [ ] You can create an order on `/orders` (manual form)
- [ ] Ask Agent: “Table 4: 2 Masala Dosa” creates a row (status `new`)
- [ ] You can advance status: new → preparing → ready → served
- [ ] You can explain: Menu Agent *reads*; Order Agent *writes*

## Day 4 — Orchestrator
**Build:** One chat box; routes to Menu or Order agent.  
**Learn:** Orchestration vs one giant prompt.  
**Check:** Give an example request and which agent handles it.

### Day 4 done when
- [ ] `/chat` shows one inbox; replies show `orchestrator → menu` or `→ order`
- [ ] “What’s vegetarian?” routes to Menu Agent (read only)
- [ ] “Table 4: 2 Masala Dosa” routes to Order Agent (writes order)
- [ ] You can explain why we don’t use one giant prompt for everything

## Day 5 — Board + Insights + roles
**Build:** Order board; “what sold most today?”; owner vs staff.  
**Learn:** Auth roles; Insights Agent; operator UI.  
**Check:** Who can edit menu vs only take orders?

### Day 5 done when
- [ ] Orders page shows a status board (new / preparing / ready / served)
- [ ] Owner can open Insights and ask “what sold most today?”
- [ ] Staff cannot edit menu; Kitchen cannot create orders / see Insights
- [ ] Role switcher in the header changes what you can do (learning stand-in for real auth)

## Day 6 — DevOps
**Build:** GitHub Action + cloud deploy.  
**Learn:** CI/CD, env vars in cloud, production URL.  
**Check:** What happens when you push to `main`?

### Day 6 done when
- [ ] Push/PR runs **build** in GitHub Actions
- [ ] Push to `main` **deploys** to Firebase Hosting
- [ ] Secrets (`VITE_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT`) are set in GitHub
- [ ] You can open the stable Hosting URL and explain push → build → deploy

Setup guide: [`docs/SETUP_DAY6_DEPLOY.md`](SETUP_DAY6_DEPLOY.md)

## Day 7 — Polish + explain
**Build:** Errors, README architecture, demo script.  
**Learn:** How to present E2E business + tech flow.  
**Check:** 3-minute demo without reading code.
