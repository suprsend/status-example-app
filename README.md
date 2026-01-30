# Status Page (SuprSend)

A DocuSign-style status page with subscription driven by **SuprSend preference categories** and a Trigger button for testing. Sections and subcategories are loaded from SuprSend (no hardcoding).

## Features

- **Status view**: Uptime bars for services.
- **Subscribe**: Email → category selection (sections and subcategories from SuprSend). Section checkbox subscribes to section + all its subcategories; subcategory checkbox subscribes to that category only. Save updates user preferences and object subscriptions.
- **Trigger**: Send a test notification only to object subscribers (no duplicate for the clicking user).

## SuprSend model

- **Categories**: Loaded from SuprSend tenant preference (`GET /v1/tenant/{tenant_id}/preference/`). Create sections and sub-categories in SuprSend → Settings → Preference categories. See `SUPRSEND-SETUP.md`.
- **User preferences**: Subscribe sets opt_in/opt_out per category and object subscriptions; unsubscribing removes from object and sets opt_out.
- **Trigger**: Sends only to the object (e.g. `object_type: "esignature"`, `id: "esignature"`); subscribers of that object receive the notification.

---

## Deploy to Vercel (production)

1. **Push** the repo to GitHub (or connect your repo in Vercel).
2. **Import** the project in [Vercel](https://vercel.com) → New Project → Import Git Repository. Root directory: `status-page` (if monorepo) or project root.
3. **Environment variables** (Vercel → Project → Settings → Environment Variables):
   - `SUPRSEND_WORKSPACE` (required)
   - `SUPRSEND_API_KEY` (required)
   - `SUPRSEND_TENANT_ID` (optional; defaults to workspace)
   - `SUPRSEND_WORKFLOW_SLUG` (optional; default `status_incident`)
4. **Build**: Vercel uses `vercel.json` — build command `npm run build`, output `dist`. API routes in `/api` run as serverless functions.
5. **Deploy**: Click Deploy. The app will be at `https://your-project.vercel.app`. Frontend and `/api/*` run on the same origin.

### Vercel structure

- **Frontend**: Vite build → `dist/` (static files). SPA rewrites send non-API routes to `index.html`.
- **API**: Each file in `api/` is a serverless function (e.g. `api/categories.js` → `/api/categories`). All use the same Express app via `server/vercel-handler.js`.

---

## Local development

1. **Install**: `npm install`
2. **Env**: Create a `.env` file with `SUPRSEND_WORKSPACE` and `SUPRSEND_API_KEY` (from [SuprSend](https://app.suprsend.com) → Developers → API Keys). Optional: `SUPRSEND_TENANT_ID`, `SUPRSEND_WORKFLOW_SLUG`.
3. **Preference categories**: In SuprSend create sections and sub-categories under Settings → Preference categories. See `SUPRSEND-SETUP.md`.
4. **Run** (two terminals):
   - `npm run dev:server` — API on port 3001
   - `npm run dev` — Vite on 5173 (proxies `/api` to 3001)
5. **Trigger workflow**: In SuprSend create a workflow with slug `status_incident` (or set `SUPRSEND_WORKFLOW_SLUG`).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
