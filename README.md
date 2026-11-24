# IntelliAttend Admin Panel

React + TypeScript + Vite + MUI admin panel. The Hostel Kitchen Management
screens are under `/dashboard/kitchen`, including Snacks Management at
`/dashboard/kitchen/snacks`.

## Local development

Create `.env.local` from `.env.example`. For a local backend, set:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
VITE_PROXY_TARGET=http://localhost:8000
```

Then start both FastAPI and Vite with:

```bash
npm install
npm run dev:all
```

Open <http://127.0.0.1:5173>. Backend configuration, Firebase Auth setup, and
the secure first-Super-Admin command are documented in
`../IntelliAttend-Server/docs/HOSTEL_KITCHEN_SETUP.md`.

## Checks

```bash
npx tsc -b
npm run lint
npm run build
```
