# Instructions for shashi26-cloud - Admin Panel

## Your Assignment

You are assigned to work on **IntelliAttend Admin Panel** only.
**NO OTHER REPOSITORY.** Do not touch any other repo.

---

## Your Access

| Repository | Your Access | What It Means |
|------------|-------------|---------------|
| IntelliAttend-AdminPanel | write | You can push branches, but ALWAYS use Pull Requests |

---

## Before You Start - Setup (One Time Only)

### Step 1: Fork the Repository
1. Go to: https://github.com/IntelliAttend/IntelliAttend-AdminPanel
2. Click **"Fork"** button (top right)
3. Select your GitHub account
4. Wait for fork to complete

### Step 2: Clone Your Fork
```bash
# Clone YOUR fork (not the original)
git clone git@github.com:shashi26-cloud/IntelliAttend-AdminPanel.git

# Go to project folder
cd IntelliAttend-AdminPanel

# Add original repo as upstream (to get latest changes)
git remote add upstream git@github.com:IntelliAttend/IntelliAttend-AdminPanel.git

# Verify remotes
git remote -v
# origin    -> YOUR fork (shashi26-cloud/IntelliAttend-AdminPanel)
# upstream  -> Original repo (IntelliAttend/IntelliAttend-AdminPanel)
```

### Step 3: Install Node.js
- Download Node.js from: https://nodejs.org
- Version 18 or higher required
- Verify installation: `node --version` and `npm --version`

### Step 4: Install Dependencies
```bash
npm install
```

### Step 5: Verify It Works
```bash
npm run dev
```
App should open at http://localhost:5173

---

## Daily Workflow (Follow This Every Time)

### Step 1: Start Your Day
```bash
# Go to your project folder
cd IntelliAttend-AdminPanel

# Switch to school-main branch (OUR WORKING BRANCH)
git checkout school-main

# Pull latest changes from original repo
git pull upstream school-main

# Push updated school-main to your fork
git push origin school-main

# Create your working branch from school-main
git checkout -b cosmetic/your-feature-name
```

**Branch naming rules:**
- Must start with `cosmetic/`
- Use lowercase, no spaces
- Be descriptive

**Good examples:**
```
cosmetic/update-login-styles
cosmetic/improve-dashboard-layout
cosmetic/add-loading-animation
cosmetic/fix-button-alignment
cosmetic/update-theme-colors
```

**Bad examples:**
```
my-changes          (missing cosmetic/ prefix)
Cosmetic/Update     (capital letters)
feature/new-api     (not cosmetic)
fix-bug             (not cosmetic)
```

### Step 2: Make Your Changes
- Edit ONLY the files listed in "Allowed Files" section below
- Test your changes: `npm run dev`
- Take screenshots of before/after

### Step 3: Save Your Work
```bash
# See what files you changed
git status

# Add ONLY the files you changed
git add src/features/*/pages/ src/shared/theme/ src/components/ src/assets/ src/index.css src/App.css

# NEVER add these:
# git add src/config/
# git add src/store/
# git add src/shared/services/
# git add src/shared/components/
# git add src/shared/hooks/
# git add src/shared/layouts/
# git add src/shared/lib/
# git add src/hooks/
# git add src/features/*/hooks/
# git add src/features/*/store/
# git add src/features/*/types.ts
# git add src/main.tsx
# git add src/App.tsx
# git add vite.config.ts
# git add package.json
# git add tsconfig*.json
# git add .env

# Commit with clear message
git commit -m "cosmetic: describe what you changed"
```

**Commit message examples:**
```
cosmetic: update login button colors to teal
cosmetric: improve dashboard card spacing
cosmetic: add shimmer loading to students page
cosmetic: fix button alignment on profile page
cosmetic: update theme colors for dark mode
```

### Step 4: Push Your Work
```bash
# Push your branch to YOUR fork
git push origin cosmetic/your-feature-name
```

### Step 5: Create Pull Request
1. Go to: https://github.com/shashi26-cloud/IntelliAttend-AdminPanel
2. You'll see a yellow banner: "cosmetic/your-feature-name had recent pushes"
3. Click **"Compare & pull request"**
4. Change the base fork to: `IntelliAttend/IntelliAttend-AdminPanel`
5. Fill out the form:
   - **Title:** `cosmetic: your change description`
   - **Description:** Explain what you changed and why
   - **Checklist:** Check all boxes confirming you only touched allowed files
6. Attach screenshots (before/after)
7. Click **"Create pull request"**

### Step 6: Wait for Review
- Owner will review your code
- You may get comments asking for changes
- If changes requested:
  1. Make the changes locally
  2. Commit: `git commit -m "cosmetic: address review feedback"`
  3. Push: `git push origin cosmetic/your-feature-name`
  4. PR auto-updates with new changes
- Once approved, owner will merge your PR

### Step 7: Clean Up
```bash
# Switch back to school-main
git checkout school-main

# Delete your local branch
git branch -d cosmetic/your-feature-name

# Pull latest (now includes your merged work)
git pull upstream school-main

# Push to your fork
git push origin school-main
```

---

## What You CAN Edit (Safe Zone)

### `src/features/*/pages/` - All Page Components

#### Auth
```
src/features/auth/pages/Login.tsx
```

#### Dashboard
```
src/features/dashboard/pages/Dashboard.tsx
```

#### Students
```
src/features/students/pages/Students.tsx
src/features/students/pages/StudentDetail.tsx
```

#### Faculty
```
src/features/faculty/pages/Faculty.tsx
src/features/faculty/pages/FacultyDetail.tsx
```

#### Classes
```
src/features/classes/pages/Classes.tsx
src/features/classes/pages/Timetable.tsx
src/features/classes/pages/SlotDefinitions.tsx
```

#### Sessions
```
src/features/sessions/pages/Sessions.tsx
```

#### Security
```
src/features/security/pages/Security.tsx
```

#### Settings
```
src/features/settings/pages/Settings.tsx
```

#### Notifications
```
src/features/notifications/pages/NotificationsList.tsx
src/features/notifications/pages/NotificationCreate.tsx
src/features/notifications/pages/NotificationPreferences.tsx
src/features/notifications/components/NotificationBell.tsx
```

#### SmartBoards
```
src/features/smartboards/pages/SmartBoards.tsx
src/features/smartboards/pages/SmartBoardDetail.tsx
src/features/smartboards/pages/SmartBoardNotify.tsx
src/features/smartboards/pages/EmergencyDispatch.tsx
src/features/smartboards/pages/AddSmartBoardDialog.tsx
```

#### Resources
```
src/features/resources/pages/FacultyResources.tsx
src/features/resources/pages/Storage.tsx
```

#### Infrastructure
```
src/features/infrastructure/pages/InfrastructureDashboard.tsx
src/features/infrastructure/pages/RoomManagement.tsx
src/features/infrastructure/pages/BoardAssignment.tsx
src/features/infrastructure/components/AddRoomDialog.tsx
src/features/infrastructure/components/EditRoomDialog.tsx
src/features/infrastructure/components/ReassignBoardDialog.tsx
```

#### Updates
```
src/features/updates/pages/UpdateManagement.tsx
```

#### Faculty Self-Service
```
src/features/faculty-self/pages/FacultyDashboard.tsx
src/features/faculty-self/pages/FacultyTimetable.tsx
src/features/faculty-self/pages/FacultySessions.tsx
src/features/faculty-self/pages/FacultyResources.tsx
```

#### Student Self-Service
```
src/features/student-self/pages/StudentDashboard.tsx
src/features/student-self/pages/StudentTimetable.tsx
src/features/student-self/pages/StudentAttendance.tsx
src/features/student-self/pages/StudentResources.tsx
```

#### HOD Portal
```
src/features/hod/pages/HodDashboard.tsx
src/features/hod/pages/DepartmentStudents.tsx
src/features/hod/pages/DepartmentFaculty.tsx
src/features/hod/pages/DepartmentAllocation.tsx
src/features/hod/pages/DepartmentSessions.tsx
src/features/hod/pages/DepartmentTimetable.tsx
```

#### Principal Portal
```
src/features/principal/pages/PrincipalDashboard.tsx
src/features/principal/pages/AllDepartments.tsx
src/features/principal/pages/AllFaculty.tsx
src/features/principal/pages/AllStudents.tsx
src/features/principal/pages/CollegeReports.tsx
```

### `src/shared/theme/ThemeContext.tsx` - Theme
```
src/shared/theme/ThemeContext.tsx
```

### `src/components/` - Shared UI Components
```
src/components/LoadingSkeleton.tsx
src/components/StatsCard.tsx
src/components/ui/auth-ui.tsx
src/components/ui/demo.tsx
src/components/ui/typewriter-text.tsx
```

### `src/assets/` - Images, Icons
```
src/assets/hero.png
src/assets/logo.png
src/assets/logo_square.png
src/assets/react.svg
src/assets/vite.svg
```

### CSS Files
```
src/index.css
src/App.css
```

---

## What You CANNOT Touch (DO NOT EDIT)

### `src/config/` - Core Configuration (CRITICAL)
```
src/config/apiClient.ts
src/config/firebase.ts
```

### `src/store/` - Authentication State (CRITICAL)
```
src/store/authStore.ts
```

### `src/shared/services/` - WebSocket (CRITICAL)
```
src/shared/services/websocketService.ts
```

### `src/shared/components/` - Protected Routes (CRITICAL)
```
src/shared/components/ProtectedRoute.tsx
src/shared/components/ErrorBoundary.tsx
src/shared/components/Forbidden403.tsx
src/shared/components/NotFound404.tsx
src/shared/components/index.ts
```

### `src/shared/hooks/` - API Heartbeat (CRITICAL)
```
src/shared/hooks/useApiHeartbeat.ts
```

### `src/shared/layouts/` - Dashboard Layout (CRITICAL)
```
src/shared/layouts/DashboardLayout.tsx
src/shared/layouts/index.ts
```

### `src/shared/lib/` - API & Utilities (CRITICAL)
```
src/shared/lib/adminService.ts
src/shared/lib/apiClient.ts
src/shared/lib/firebase.ts
src/shared/lib/subjectUtils.ts
src/shared/lib/index.ts
```

### `src/hooks/` - Legacy Hooks (CRITICAL)
```
src/hooks/useApi.ts
src/hooks/useFaculty.ts
src/hooks/useSessions.ts
src/hooks/useStats.ts
src/hooks/useStudents.ts
```

### `src/features/*/hooks/` - Feature Hooks (CRITICAL)
```
src/features/faculty/hooks/useFaculty.ts
src/features/classes/hooks/useClasses.ts
src/features/classes/hooks/useSlotDefinitions.ts
src/features/classes/hooks/useSubjects.ts
src/features/notifications/hooks/useNotifications.ts
src/features/resources/hooks/useResources.ts
src/features/resources/hooks/useAdminResources.ts
src/features/faculty-self/hooks/useFaculty.ts
src/features/student-self/hooks/useStudent.ts
src/features/hod/hooks/useHod.ts
src/features/principal/hooks/usePrincipal.ts
```

### `src/features/*/store/` - Feature Stores (CRITICAL)
```
src/features/auth/store/authStore.ts
src/features/notifications/store/notificationStore.ts
```

### `src/features/*/types.ts` - TypeScript Types (CRITICAL)
```
src/features/notifications/types.ts
src/features/resources/types.ts
src/features/faculty-self/types.ts
src/features/student-self/types.ts
src/features/hod/types.ts
src/features/principal/types.ts
```

### App Entry Points (CRITICAL)
```
src/main.tsx
src/App.tsx
src/App.css (if modifying logic, not styles)
```

### Config Files (CRITICAL)
```
vite.config.ts
package.json
package-lock.json
tsconfig.json
tsconfig.app.json
tsconfig.node.json
wrangler.toml
.env
.env.example
eslint.config.js
```

---

## Code Style Rules

### TypeScript/React
```tsx
// Use functional components
const MyComponent: React.FC = () => { };

// Use TypeScript interfaces
interface MyProps {
  title: string;
  count: number;
}

// Use meaningful names
// BAD:  const x = 10;
// GOOD: const studentCount = 10;

// Use MUI sx prop or Tailwind classes
<Box sx={{ p: 2, backgroundColor: 'primary.main' }}>
<div className="flex items-center gap-4 p-4">
```

### File Naming
```
// Pages
src/features/{feature}/pages/{FeatureName}.tsx

// Components
src/components/{ComponentName}.tsx

// Hooks
src/features/{feature}/hooks/use{Feature}.ts
```

### Commit Messages
```
cosmetic: <action> <what>

Examples:
cosmetic: update login button colors
cosmetic: improve dashboard spacing
cosmetic: add loading skeleton to students
cosmetic: fix button alignment on profile
cosmetic: update theme for dark mode
```

---

## What Gets Your Work REJECTED

| Reason | Example |
|--------|---------|
| Editing wrong files | Changed `src/config/apiClient.ts` |
| Non-cosmetic changes | Modified API logic in `src/hooks/useApi.ts` |
| No screenshots | Submitted PR without before/after images |
| Vague description | "Fixed stuff" or "Updated things" |
| Bad commit message | "update" or "fix" |
| Missing checklist | Didn't confirm only cosmetic changes |
| Multiple unrelated changes | Changed login + dashboard + reports in one PR |

---

## GitHub Rules

### DO
- Always create a new branch for each feature
- Always use Pull Requests
- Write clear commit messages
- Add screenshots to PRs
- Respond to review feedback promptly
- Keep your fork updated with upstream

### DON'T
- Push directly to `school-main` branch
- Edit files outside your allowed zone
- Commit `package.json` changes
- Add new npm dependencies
- Delete files you didn't create
- Merge your own PRs
- Force push (`git push --force`)
- Touch `main`, `dev`, or `master` branches

---

## Getting Help

### If Something Breaks
```bash
# Discard all local changes
git checkout .
git clean -fd

# Start fresh
git checkout school-main
git pull upstream school-main
```

### If You're Confused
1. Read the code comments in existing files
2. Look at similar features for patterns
3. Ask in the Pull Request comments
4. Do NOT guess - ask before coding

### Useful Commands
```bash
# Check status
git status

# See what changed
git diff

# See commit history
git log --oneline -10

# Undo last commit (keep changes)
git reset --soft HEAD~1

# Discard all changes
git checkout .

# Sync with original repo
git pull upstream school-main
```

---

## Summary

| Rule | Details |
|------|---------|
| **Repo** | IntelliAttend-AdminPanel ONLY |
| **Working Branch** | `school-main` (start from here) |
| **Branch prefix** | `cosmetic/` |
| **Allowed files** | `src/features/*/pages/`, `src/shared/theme/`, `src/components/`, `src/assets/`, `src/index.css`, `src/App.css` |
| **Forbidden files** | `src/config/`, `src/store/`, `src/shared/services/`, `src/shared/components/`, `src/shared/hooks/`, `src/shared/layouts/`, `src/shared/lib/`, `src/hooks/`, `src/features/*/hooks/`, `src/features/*/store/`, `src/features/*/types.ts`, `src/main.tsx`, `src/App.tsx`, all config files |
| **Forbidden branches** | `main`, `dev`, `master` (DO NOT TOUCH) |
| **Workflow** | Fork → Branch from school-main → Edit → Commit → Push → PR → Wait for review |
| **PR requirement** | Screenshots + description + checklist |
| **Review** | Owner reviews, may ask for changes |
| **Merge** | Only owner merges |

**Follow these instructions exactly. No exceptions.**
