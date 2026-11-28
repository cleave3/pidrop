# PiDrop — Creator Micro-Storefront & Tip Jar (Staging / Testnet)

PiDrop is a mobile-first Pi Network digital drops marketplace and creator tip jar built with React + Vite (`yarn`), Express + TypeScript (`yarn` + `owi-validator`), and SQLite.

## Project Structure

- `frontend/` — React 19 + Vite + Tailwind CSS v4 + TanStack Query + Zustand + Pi SDK (`https://sdk.minepi.com/pi-sdk.js`)
- `backend/` — Modular Express API (`src/core`, `src/middleware`, `src/models`, `src/modules/{auth,drops,payments}`) with SQLite (`better-sqlite3` WAL mode) and `app.js` cPanel Passenger entrypoint
- `.github/workflows/` — CI (`ci.yml`) and SSH cPanel auto-deployment (`deploy-cpanel.yml`)

## Local Development (Pi Sandbox)

1. Copy env templates:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
2. Install dependencies & run backend (`http://localhost:4000`):
   ```bash
   cd backend && yarn install && yarn dev
   ```
3. Install dependencies & run frontend (`http://localhost:5173`):
   ```bash
   cd frontend && yarn install && yarn dev
   ```
4. Open the **Staging `sandbox_url`** from Pi Developers (`development_url` = `http://localhost:5173`).

## cPanel Auto-Deployment Setup

Configure these **GitHub Secrets** (under the `staging` Environment or Repository Secrets):
- `CPANEL_SSH_HOST` — Your cPanel server hostname or IP
- `CPANEL_SSH_PORT` — SSH port (usually `22` or custom cPanel port)
- `CPANEL_SSH_USER` — cPanel SSH username
- `CPANEL_SSH_KEY` — Private SSH deploy key
- `CPANEL_SSH_PASSPHRASE` — Optional SSH key passphrase (required if `CPANEL_SSH_KEY` is passphrase-protected)
- `CPANEL_BACKEND_DIR` — Absolute path to your cPanel Node.js app root (e.g. `/home/<user>/pidrop-api`)
- `CPANEL_FRONTEND_DIR` — Optional absolute path to your frontend web root (e.g. `/home/<user>/public_html`)

Configure these **GitHub Repository Variables** (optional):
- `VITE_API_BASE_URL` — Public HTTPS URL of your cPanel API (e.g. `https://api.yourdomain.com`)
- `VITE_PI_SANDBOX` — `true` for Staging Testnet, `false` for Production Mainnet
- `CPANEL_NODE_BIN_DIR` — Path to cPanel Nodevenv bin dir (e.g. `/home/<user>/nodevenv/pidrop-api/20/bin`)

On cPanel itself:
- Create a Node.js Application via **Setup Node.js App** pointing to `CPANEL_BACKEND_DIR` with startup file `app.js`.
- Add `PI_NETWORK_API_KEY`, `PI_WALLET_SEED` (for A2U creator payouts), `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, and `NODE_ENV=production` in cPanel's Node.js App environment variables (or `CPANEL_BACKEND_DIR/.env`).
