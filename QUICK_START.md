# Quick Start for Collaborators

## Your Role
You are making **cosmetic changes only** - colors, fonts, spacing, layouts, animations. You do NOT touch business logic, API calls, state management, routing, or configuration.

---

## 1-Minute Setup

```bash
# 1. Fork repo on GitHub (click Fork button)

# 2. Clone your fork
git clone git@github.com:YOUR_USERNAME/IntelliAttend-AdminPanel.git
cd IntelliAttend-AdminPanel

# 3. Add original repo as upstream
git remote add upstream git@github.com:IntelliAttend/IntelliAttend-AdminPanel.git

# 4. Install dependencies
npm install

# 5. Create your branch
git checkout -b cosmetic/my-changes

# 6. Start dev server
npm run dev
# App runs at http://localhost:5173
```

---

## What You CAN Edit

```
src/features/*/pages/    # Page components
src/shared/theme/        # Theme (colors, fonts, dark/light mode)
src/components/          # Shared UI components
src/assets/              # Images, icons, logos
src/index.css            # Global styles
src/App.css              # App-level styles
```

---

## What You CANNOT Edit

```
src/main.tsx             # App entry point
src/App.tsx              # Root component, routes, auth
src/config/              # API client, Firebase
src/store/               # Auth state (Zustand)
src/shared/services/     # WebSocket
src/shared/components/   # ErrorBoundary, ProtectedRoute, 403, 404
src/shared/hooks/        # API heartbeat
src/shared/layouts/      # DashboardLayout (sidebar, AppBar)
src/shared/lib/          # API client, admin service
src/hooks/               # Legacy hooks
src/features/*/hooks/    # Feature API hooks
src/features/*/store/    # Feature stores
src/features/*/types.ts  # TypeScript types
vite.config.ts           # Build config
package.json             # Dependencies
tsconfig*.json           # TypeScript config
.env                     # Environment variables
```

---

## Workflow

```bash
# 1. Create branch
git checkout -b cosmetic/my-feature

# 2. Make changes (ONLY in allowed folders)

# 3. Test
npm run dev

# 4. Commit
git add src/features/*/pages/ src/shared/theme/ src/components/ src/assets/
git commit -m "cosmetic: describe your change"

# 5. Push to YOUR fork
git push origin cosmetic/my-feature

# 6. Open Pull Request on GitHub
```

---

## PR Checklist

Before submitting PR, confirm:
- [ ] Only modified files in `src/features/*/pages/`, `src/shared/theme/`, `src/components/`, or `src/assets/`
- [ ] Did NOT touch `src/config/`, `src/store/`, `src/shared/services/`, `src/shared/components/`, `src/shared/hooks/`, `src/shared/layouts/`, `src/shared/lib/`
- [ ] Did NOT modify `src/hooks/`, `src/features/*/hooks/`, `src/features/*/store/`, or `src/features/*/types.ts`
- [ ] Did NOT modify `src/main.tsx`, `src/App.tsx`, `vite.config.ts`, `package.json`, or `tsconfig*.json`
- [ ] Added before/after screenshots
- [ ] Changes are purely cosmetic

---

## Need Help?

- Read `COLLABORATION_GUIDE.md` for full details
- Look at existing code for patterns
- Check React docs: https://react.dev
- Check MUI docs: https://mui.com
- Check Tailwind docs: https://tailwindcss.com
