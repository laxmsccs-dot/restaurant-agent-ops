# Day 2 cloud setup — Firebase + Gemini

App code is already ready. You only need accounts + `.env` values.

---

## A. Firebase (Add/Edit dish → cloud)

1. Open [Firebase Console](https://console.firebase.google.com/) → **Add project** (e.g. `restaurant-agent-ops`).
2. **Build → Firestore Database → Create database**
   - Start in **test mode** for learning (open read/write ~30 days).
   - Pick a region close to you (e.g. `asia-south1`).
3. **Project settings** (gear) → **Your apps** → **Web** (`</>`) → register app.
4. Copy the `firebaseConfig` object into `.env`:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=YOUR_PROJECT.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=YOUR_PROJECT
VITE_FIREBASE_STORAGE_BUCKET=YOUR_PROJECT.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

5. Restart `npm run dev:all`.
6. Open **Menu** — storage should say **Firestore**. First load seeds sample dishes into the `menu` collection.

---

## B. Gemini (Ask Agent → LLM)

1. Open [Google AI Studio](https://aistudio.google.com/apikey) → **Create API key**.
2. Put it in `.env` (**no** `VITE_` prefix):

```env
GEMINI_API_KEY=...
PORT=3001
```

3. Restart `npm run dev:all`.
4. API log should say `Gemini: configured`.
5. On Menu → Ask Agent → reply mode should be **gemini**.

---

## Check

| Check | Expected |
|-------|----------|
| Menu page header | `Storage: Firestore` |
| Firebase console → Firestore | `menu` documents after seed/add |
| Ask “what’s vegetarian?” | `mode: gemini` (or `rules` if key missing) |

`.env` is gitignored — never commit keys.
