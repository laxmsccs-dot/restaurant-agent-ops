# Day 6 — CI/CD + Firebase Hosting

## What Day 6 does

```text
Push to main on GitHub
      ↓
GitHub Actions builds the React app (with Firebase env secrets)
      ↓
Deploys dist/ to Firebase Hosting
      ↓
Same public URL every time (e.g. https://restaurant-agent-ops.web.app)
```

## One-time setup (you do this once)

### 1. Enable Hosting in Firebase
1. Open [Firebase Console](https://console.firebase.google.com/) → project **restaurant-agent-ops**
2. **Build → Hosting → Get started** (or Enable)
3. You can skip the CLI steps in the console — GitHub will deploy for you

### 2. Create a service account for GitHub Actions
1. Firebase Console → ⚙️ **Project settings** → **Service accounts**
2. Click **Generate new private key** (or open Google Cloud Console link)
3. In Google Cloud Console → **IAM & Admin → Service accounts**
4. Create/use a service account with role **Firebase Hosting Admin** (and ideally **Service Account User**)
5. Create a JSON key → download the file
6. Open the JSON file, copy **all** contents

### 3. Add GitHub secrets
Repo → **Settings → Secrets and variables → Actions → New repository secret**

| Secret name | Value |
|-------------|--------|
| `VITE_FIREBASE_API_KEY` | from your local `.env` |
| `VITE_FIREBASE_AUTH_DOMAIN` | from `.env` |
| `VITE_FIREBASE_PROJECT_ID` | `restaurant-agent-ops` |
| `VITE_FIREBASE_STORAGE_BUCKET` | from `.env` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | from `.env` |
| `VITE_FIREBASE_APP_ID` | from `.env` |
| `FIREBASE_SERVICE_ACCOUNT` | entire JSON key file contents |

Or from a machine with `gh` logged in (never commit the JSON):

```bash
gh secret set FIREBASE_SERVICE_ACCOUNT < path/to/key.json
```

### 4. Push to main
Any push to `main` runs **build**, then **deploy**.

Check: GitHub → **Actions** tab → green check → open Hosting URL from the deploy log / Firebase Console.

## Firestore security rules (version controlled)

Rules live in [`firestore.rules`](../firestore.rules) and are wired into
`firebase.json`. The deploy job publishes them with
`firebase deploy --only firestore:rules`, so rules change through a **reviewed commit**
instead of a click in the Console.

Why this matters: Firestore "test mode" rules expire after 30 days. When they do, the app
fails with **“Missing or insufficient permissions”** even though the in-app Role dropdown
says Owner — that dropdown is UI-only and is not security.

### Extra permission needed once
The `FIREBASE_SERVICE_ACCOUNT` used for hosting may not be allowed to publish rules.
In Google Cloud Console → **IAM & Admin → IAM**, add to that service account:

| Role | Why |
|------|-----|
| **Firebase Rules Admin** | Publish Firestore rules |

If the deploy step fails with a `403` / permission error, this role is what's missing.

### Adding a new collection
Open access is granted per collection, and everything else is denied. After adding a new
module, add its collection to `firestore.rules` or its reads will fail.

## What is live vs local

| Piece | On Firebase Hosting URL |
|-------|-------------------------|
| Menu / Orders / Insights UI | Yes |
| Firestore (if rules allow) | Yes |
| Express `/api` Menu/Order agents | **No** — still `npm run server` locally |
| Client fallback rules | Yes (agents still work offline-style) |

Day 6 ships the **frontend**. Cloud API hosting can be a later upgrade (Cloud Run / Functions).

## Check (learning)

Answer in your own words: *What happens when you push to `main`?*
