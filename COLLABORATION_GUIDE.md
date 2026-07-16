# IntelliAttend Admin Panel - Collaboration Guide

## About the Project

**IntelliAttend Admin Panel** is a web-based administration portal for managing the entire IntelliAttend attendance ecosystem. It supports 6 user roles with different access levels.

### User Roles

| Role | Access Level |
|------|-------------|
| `admin` | Academic management (students, faculty, classes, timetable) |
| `super_admin` | Infrastructure (rooms, smartboards, security, updates) |
| `faculty` | Self-service (timetable, sessions, resources) |
| `student` | Self-service (timetable, attendance, resources) |
| `hod` | Department-level oversight |
| `principal` | College-wide oversight |

### Tech Stack
- **Framework:** React 19 + TypeScript
- **Build Tool:** Vite 8
- **UI Library:** MUI (Material UI) 7
- **Styling:** Tailwind CSS 4
- **State Management:** Zustand + TanStack React Query
- **HTTP Client:** Axios
- **Authentication:** Firebase Auth (JWT)
- **Charts:** Recharts
- **Icons:** Lucide React
- **Deployment:** Cloudflare Pages

---

## Repository Structure

```
IntelliAttend-AdminPanel/
|
|-- src/
|   |-- main.tsx                    # Entry point
|   |-- App.tsx                     # Root component, routes, auth
|   |-- config/                     # Core configuration
|   |-- store/                      # Zustand auth store
|   |-- shared/                     # Shared infrastructure
|   |   |-- components/             # ErrorBoundary, ProtectedRoute, 403, 404
|   |   |-- hooks/                  # API heartbeat
|   |   |-- layouts/                # DashboardLayout (sidebar, AppBar)
|   |   |-- lib/                    # API client, admin service
|   |   |-- services/               # WebSocket service
|   |   |-- theme/                  # Theme context (light/dark)
|   |-- features/                   # Domain feature modules
|   |   |-- auth/                   # Login
|   |   |-- dashboard/              # Admin dashboard
|   |   |-- students/               # Student management
|   |   |-- faculty/                # Faculty management
|   |   |-- classes/                # Class/timetable management
|   |   |-- sessions/               # Session monitoring
|   |   |-- security/               # Security audit log
|   |   |-- settings/               # App settings
|   |   |-- notifications/          # Push notifications
|   |   |-- smartboards/            # Smartboard management
|   |   |-- resources/              # File/resource management
|   |   |-- infrastructure/         # Room/board assignment
|   |   |-- updates/                # OTA updates
|   |   |-- faculty-self/           # Faculty self-service
|   |   |-- student-self/           # Student self-service
|   |   |-- hod/                    # HOD portal
|   |   |-- principal/              # Principal portal
|   |-- hooks/                      # Legacy hooks
|   |-- pages/                      # Legacy pages
|   |-- components/                 # Legacy components
|   |-- assets/                     # Images, icons
|   |-- theme/                      # Legacy theme
|
|-- public/                         # Static assets
|-- docs/                           # Documentation
|-- tests/                          # Test files
```

---

## What You CAN Edit (Cosmetic Changes Only)

### 1. `src/features/*/pages/` - Feature Screens

#### Auth
- `auth/pages/Login.tsx` - Login page

#### Dashboard
- `dashboard/pages/Dashboard.tsx` - Admin dashboard

#### Students
- `students/pages/Students.tsx` - Student list
- `students/pages/StudentDetail.tsx` - Student detail

#### Faculty
- `faculty/pages/Faculty.tsx` - Faculty list
- `faculty/pages/FacultyDetail.tsx` - Faculty detail

#### Classes
- `classes/pages/Classes.tsx` - Class management
- `classes/pages/Timetable.tsx` - Timetable grid
- `classes/pages/SlotDefinitions.tsx` - Slot definitions

#### Sessions
- `sessions/pages/Sessions.tsx` - Session monitoring

#### Security
- `security/pages/Security.tsx` - Security audit log

#### Settings
- `settings/pages/Settings.tsx` - App settings

#### Notifications
- `notifications/pages/NotificationsList.tsx` - Notification list
- `notifications/pages/NotificationCreate.tsx` - Create notification
- `notifications/pages/NotificationPreferences.tsx` - Notification settings
- `notifications/components/NotificationBell.tsx` - Notification bell

#### SmartBoards
- `smartboards/pages/SmartBoards.tsx` - Board inventory
- `smartboards/pages/SmartBoardDetail.tsx` - Board detail
- `smartboards/pages/SmartBoardNotify.tsx` - Board notifications
- `smartboards/pages/EmergencyDispatch.tsx` - Emergency alerts
- `smartboards/pages/AddSmartBoardDialog.tsx` - Add board dialog

#### Resources
- `resources/pages/FacultyResources.tsx` - Resource management
- `resources/pages/Storage.tsx` - Storage management

#### Infrastructure
- `infrastructure/pages/InfrastructureDashboard.tsx` - Infra dashboard
- `infrastructure/pages/RoomManagement.tsx` - Room management
- `infrastructure/pages/BoardAssignment.tsx` - Board assignment
- `infrastructure/components/AddRoomDialog.tsx` - Add room dialog
- `infrastructure/components/EditRoomDialog.tsx` - Edit room dialog
- `infrastructure/components/ReassignBoardDialog.tsx` - Reassign board dialog

#### Updates
- `updates/pages/UpdateManagement.tsx` - Update management

#### Faculty Self-Service
- `faculty-self/pages/FacultyDashboard.tsx` - Faculty dashboard
- `faculty-self/pages/FacultyTimetable.tsx` - Faculty timetable
- `faculty-self/pages/FacultySessions.tsx` - Faculty sessions
- `faculty-self/pages/FacultyResources.tsx` - Faculty resources

#### Student Self-Service
- `student-self/pages/StudentDashboard.tsx` - Student dashboard
- `student-self/pages/StudentTimetable.tsx` - Student timetable
- `student-self/pages/StudentAttendance.tsx` - Student attendance
- `student-self/pages/StudentResources.tsx` - Student resources

#### HOD Portal
- `hod/pages/HodDashboard.tsx` - HOD dashboard
- `hod/pages/DepartmentStudents.tsx` - Department students
- `hod/pages/DepartmentFaculty.tsx` - Department faculty
- `hod/pages/DepartmentAllocation.tsx` - Department allocation
- `hod/pages/DepartmentSessions.tsx` - Department sessions
- `hod/pages/DepartmentTimetable.tsx` - Department timetable

#### Principal Portal
- `principal/pages/PrincipalDashboard.tsx` - Principal dashboard
- `principal/pages/AllDepartments.tsx` - All departments
- `principal/pages/AllFaculty.tsx` - All faculty
- `principal/pages/AllStudents.tsx` - All students
- `principal/pages/CollegeReports.tsx` - College reports

### 2. `src/shared/theme/ThemeContext.tsx` - Theme

| File | Description |
|------|-------------|
| `ThemeContext.tsx` | Light/dark mode, colors, fonts, MUI theme |

### 3. `src/components/` - Shared Components

| File | Description |
|------|-------------|
| `LoadingSkeleton.tsx` | Loading skeleton |
| `StatsCard.tsx` | Stats card |
| `ui/auth-ui.tsx` | Auth UI components |
| `ui/demo.tsx` | Demo components |
| `ui/typewriter-text.tsx` | Typewriter text effect |

### 4. `src/assets/` - Static Resources
- Images (PNG, JPG, SVG)
- Icons
- Logos

### 5. `src/index.css` and `src/App.css` - Styles

---

## What You CANNOT Touch (DO NOT EDIT)

### Critical Files - Breaking Changes Risk

| File/Directory | Why It's Critical |
|----------------|-------------------|
| `src/main.tsx` | App entry point, React root setup |
| `src/App.tsx` | Root component, routing, auth bootstrap |
| `src/config/` | API client, Firebase config |
| `src/store/` | Authentication state (Zustand) |
| `src/shared/services/` | WebSocket, real-time communication |
| `src/shared/components/` | ErrorBoundary, ProtectedRoute, 403, 404 |
| `src/shared/hooks/` | API heartbeat, connectivity |
| `src/shared/layouts/` | DashboardLayout (sidebar, AppBar) |
| `src/shared/lib/` | API client, admin service, utilities |
| `src/hooks/` | Legacy hooks (API queries/mutations) |
| `src/features/*/hooks/` | Feature-specific API hooks |
| `src/features/*/store/` | Feature-specific stores |
| `src/features/*/types.ts` | TypeScript type definitions |
| `vite.config.ts` | Build configuration |
| `package.json` | Dependencies |
| `tsconfig*.json` | TypeScript configuration |
| `wrangler.toml` | Deployment configuration |
| `.env` / `.env.example` | Environment variables |

### Specific Critical Files

#### `src/config/` - DO NOT EDIT
- `config/apiClient.ts` - Axios HTTP client with JWT
- `config/firebase.ts` - Firebase initialization

#### `src/store/` - DO NOT EDIT
- `store/authStore.ts` - Zustand auth store

#### `src/shared/` - DO NOT EDIT
- `shared/services/websocketService.ts` - WebSocket client
- `shared/components/ProtectedRoute.tsx` - Auth guard
- `shared/components/ErrorBoundary.tsx` - Error boundary
- `shared/hooks/useApiHeartbeat.ts` - API health check
- `shared/layouts/DashboardLayout.tsx` - App shell
- `shared/lib/adminService.ts` - Admin API calls
- `shared/lib/apiClient.ts` - API client re-export
- `shared/lib/subjectUtils.ts` - Subject utilities

#### `src/features/*/hooks/` - DO NOT EDIT
- All React Query hooks (data fetching, mutations)

#### `src/features/*/store/` - DO NOT EDIT
- All Zustand stores (state management)

#### `src/features/*/types.ts` - DO NOT EDIT
- All TypeScript interfaces

#### Config Files - DO NOT EDIT
- `vite.config.ts` - Vite build config
- `package.json` - NPM dependencies
- `tsconfig.json` - TypeScript config
- `tsconfig.app.json` - App TypeScript config
- `tsconfig.node.json` - Node TypeScript config
- `wrangler.toml` - Cloudflare deployment
- `.env` - Environment variables

---

## How to Work (Step-by-Step)

### 1. Fork the Repository
1. Go to: `https://github.com/IntelliAttend/IntelliAttend-AdminPanel`
2. Click **"Fork"** button (top right)
3. Select your GitHub account
4. Wait for fork to complete

### 2. Clone Your Fork
```bash
# Clone YOUR fork (not the original)
git clone git@github.com:YOUR_USERNAME/IntelliAttend-AdminPanel.git

# Navigate to project
cd IntelliAttend-AdminPanel

# Add original repo as upstream
git remote add upstream git@github.com:IntelliAttend/IntelliAttend-AdminPanel.git

# Verify remotes
git remote -v
# origin    -> YOUR fork
# upstream  -> Original repo
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Create a Feature Branch
```bash
# Make sure you're on main
git checkout main

# Pull latest from original
git pull upstream main

# Create your branch
git checkout -b cosmetic/your-feature-name

# Examples:
git checkout -b cosmetic/update-login-styles
git checkout -b cosmetic/improve-dashboard-layout
git checkout -b cosmetic/add-loading-animation
```

### 5. Start Development Server
```bash
npm run dev
```
App runs at `http://localhost:5173`

### 6. Make Your Changes
- **ONLY edit files in:**
  - `src/features/*/pages/` (page components)
  - `src/shared/theme/` (theme customization)
  - `src/components/` (shared UI components)
  - `src/assets/` (images, icons)
  - `src/index.css`, `src/App.css` (styles)

### 7. Commit Your Changes
```bash
# Stage changes
git add src/features/*/pages/ src/shared/theme/ src/components/ src/assets/ src/index.css src/App.css

# Check what you're committing
git status

# Commit with descriptive message
git commit -m "cosmetic: update login page styles"

# Commit message examples:
# "cosmetic: improve dashboard card spacing"
# "cosmetic: add loading skeleton to students page"
# "cosmetic: update theme colors for dark mode"
# "cosmetic: fix button alignment on profile page"
```

### 8. Push to YOUR Fork
```bash
git push origin cosmetic/your-feature-name
```

### 9. Create Pull Request
1. Go to YOUR fork on GitHub
2. Click **"Compare & pull request"**
3. Ensure:
   - **Base:** `IntelliAttend/IntelliAttend-AdminPanel` → `main`
   - **Compare:** `YOUR_USERNAME` → `cosmetic/your-feature-name`
4. Fill out the PR template:
   - Check "Cosmetic (UI only)"
   - Describe your changes
   - Add before/after screenshots
   - Confirm checklist items
5. Click **"Create pull request"**

### 10. Wait for Review
- Owner will review your changes
- May request changes or approve
- Once approved, your changes will be merged

---

## Pull Request Rules

### PR Title Format
```
cosmetic: <short description>
```

Examples:
- `cosmetic: update login button colors`
- `cosmetic: improve dashboard spacing`
- `cosmetric: add shimmer loading to students`

### PR Description Must Include
1. **Type of Change** - Check "Cosmetic (UI only)"
2. **Description** - What you changed and why
3. **Screenshots** - Before/after images (required for UI changes)
4. **Checklist** - Confirm you only touched allowed files

### What Gets Your PR Rejected
- Editing files in `src/config/`, `src/store/`, `src/shared/services/`, `src/shared/components/`, `src/shared/hooks/`, `src/shared/layouts/`, `src/shared/lib/`
- Editing `src/hooks/`, `src/features/*/hooks/`, `src/features/*/store/`, `src/features/*/types.ts`
- Editing `src/main.tsx`, `src/App.tsx`
- Editing `vite.config.ts`, `package.json`, `tsconfig*.json`
- Editing `.env` files
- Non-cosmetic changes (logic, API, state management)
- No screenshots for UI changes
- Vague description

---

## Code Style Guidelines

### TypeScript/React Conventions
```tsx
// Use functional components with hooks
const MyComponent: React.FC = () => { };

// Use TypeScript interfaces for props
interface MyComponentProps {
  title: string;
  count: number;
}

const MyComponent: React.FC<MyComponentProps> = ({ title, count }) => { };

// Use meaningful variable names
// BAD:  const x = 10;
// GOOD: const studentCount = 10;
```

### Component Structure
```tsx
import React from 'react';
import { Box, Typography } from '@mui/material';

interface MyPageProps {
  // props
}

const MyPage: React.FC<MyPageProps> = () => {
  return (
    <Box>
      <Typography variant="h4">My Page</Typography>
    </Box>
  );
};

export default MyPage;
```

### Styling Approaches
```tsx
// 1. MUI sx prop (preferred for MUI components)
<Box sx={{ p: 2, backgroundColor: 'primary.main' }}>

// 2. Tailwind CSS classes
<div className="flex items-center gap-4 p-4">

// 3. MUI styled components
const StyledBox = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2),
}));

// Use ThemeContext for theme access
import { useTheme } from '@shared/theme/ThemeContext';
const { mode, toggleTheme } = useTheme();
```

### File Naming
```
// Feature pages
src/features/{feature}/pages/{FeatureName}.tsx

// Feature hooks
src/features/{feature}/hooks/use{Feature}.ts

// Feature types
src/features/{feature}/types.ts

// Components
src/components/{ComponentName}.tsx
```

---

## Common Tasks

### Change Colors
1. Edit `src/shared/theme/ThemeContext.tsx`
2. Modify color definitions in `createTheme`
3. Test in both light and dark mode

### Modify a Page
1. Find the page in `src/features/{feature}/pages/`
2. Edit the component
3. Run `npm run dev` to test
4. Take before/after screenshots

### Add a New Component
1. Create file in `src/components/`
2. Follow existing component patterns
3. Make it reusable (accept props)

### Update Styles
1. Edit `src/index.css` for global styles
2. Edit `src/App.css` for app-level styles
3. Use Tailwind classes or MUI sx prop

---

## Getting Help

### If You're Stuck
1. Read the code comments in existing files
2. Look at similar features for patterns
3. Check React documentation: https://react.dev
4. Check MUI documentation: https://mui.com
5. Check Tailwind documentation: https://tailwindcss.com
6. Ask in the PR comments

### Useful Commands
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Run linter
npm run lint

# Run tests
npm run test
```

---

## Summary

| Action | Allowed? |
|--------|----------|
| Edit `src/features/*/pages/` | Yes |
| Edit `src/shared/theme/` | Yes |
| Edit `src/components/` | Yes |
| Edit `src/assets/` | Yes |
| Edit `src/index.css`, `src/App.css` | Yes |
| Edit `src/config/` | NO |
| Edit `src/store/` | NO |
| Edit `src/shared/services/` | NO |
| Edit `src/shared/components/` | NO |
| Edit `src/shared/hooks/` | NO |
| Edit `src/shared/layouts/` | NO |
| Edit `src/shared/lib/` | NO |
| Edit `src/hooks/` | NO |
| Edit `src/features/*/hooks/` | NO |
| Edit `src/features/*/store/` | NO |
| Edit `src/features/*/types.ts` | NO |
| Edit `src/main.tsx`, `src/App.tsx` | NO |
| Edit `vite.config.ts`, `package.json` | NO |
| Edit `.env` files | NO |
| Push to main branch | NO |
| Create PR | Yes (requires review) |

**Remember:** You are making COSMETIC changes only (colors, fonts, spacing, layouts). Any logic changes will be rejected.
