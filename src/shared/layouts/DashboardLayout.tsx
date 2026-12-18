import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuthStore } from '@features/auth/store/authStore'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Button,
  Stack,
  Typography,
  TextField,
  InputAdornment,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  Avatar,
  alpha,
  Tooltip,
  Menu,
  MenuItem,
  Select,
  CircularProgress,
} from '@mui/material'
import { useApiHeartbeat } from '@shared/hooks/useApiHeartbeat'
import { capabilityAllowed, useCapabilities } from '@hooks/useCapabilities'
import { canSeeNavItem } from '@shared/lib/navAccess'
import { isExamRole } from '@shared/lib/displayRole'
import { moduleForPath, pathCapabilityAllowed, pathFeatureAllowed, pathFeatureFlagAllowed, pathModuleAllowed, useEffectiveAxis, useMeContext, useMyOrgUnits } from '@hooks/useMeContext'
import { getActiveScope, setActiveScope } from '@config/scope'
import { useActiveSupportSessions } from '@features/platform/api/usePlatform'
import { auth } from '@shared/lib/firebase'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { NotificationBell } from '@features/notifications/components/NotificationBell'
import {
  BarChart3,
  Menu as MenuIcon,
  LayoutDashboard,
  Users,
  UserSquare2,
  BookOpen,
  History,
  Settings,
  LogOut,
  Calendar,
  CalendarDays,
  Clock,
  Fingerprint,
  Sun,
  Moon,
  ChevronDown,
  UserCircle,
  Bell,
  Monitor,
  FileUp,
  FileText,
  Database,
  Upload,
  Building2,
  Layers,
  ClipboardList,
  CalendarClock,
  Maximize2,
  Minimize2,
  UserX,
  HelpCircle,
  CreditCard,
  Radio,
  Settings2,
  GitBranch,
  ShieldCheck,
  FilePlus2,
  Table2,
  Wallet,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  Award,
  ShieldAlert,
  MessageSquare,
  KeyRound,
  Bus,
  FileSpreadsheet,
  Sparkles,
  Search,
} from 'lucide-react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
// animations removed
import logoSquare from '@assets/logo_square.png'
import { SessionNavBar } from '@/components/ui/sidebar'

const drawerWidth = 260

/**
 * The sidebar collapse state is persisted so it survives the layout remounting
 * (for example when entering the full-height template designer) and page
 * reloads. Without this the sidebar reverted to its default expanded layout.
 */
const SIDEBAR_COLLAPSED_KEY = 'ia.sidebar.collapsed'

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function persistSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0')
  } catch {
    // Storage can be unavailable (private mode); the in-memory state still works.
  }
}

interface SidebarRoute {
  text: string
  icon: React.ReactNode
  path: string
  allowedAxes: string[]
  /** If set, user must have ALL of these permissions to see this route */
  requiredPermissions?: string[]
  /**
   * Resolved permissions from /api/v1/me/context. Checked as an ANY-of list so
   * an institution-defined role (exam_cell) is honoured even when the user's
   * legacy users.role would not grant the permission.
   */
  requiredResolvedPermissions?: string[]
  /** Module that must be bought (platform toggle) — hides when not bought */
  module?: string
  /** Sidebar category: consecutive items sharing a group render together
   *  under one label with a left edge line (one batch). */
  group?: string
}

const masterSidebarConfig: SidebarRoute[] = [
  // --- Platform governance (Super Admin) ---
  // Rendered with the same sidebar shell as the institution admin, instead of
  // the old top-tab PlatformShell.
  { text: 'Dashboard',        icon: <LayoutDashboard size={20} />, path: '/platform/id-cards',                  allowedAxes: ['platform'] },
  { text: 'Templates',        icon: <Layers size={20} />,          path: '/platform/id-cards/templates',        allowedAxes: ['platform'] },
  { text: 'Features',         icon: <Settings2 size={20} />,       path: '/platform/id-cards/features',         allowedAxes: ['platform'] },
  { text: 'Platform Admins',  icon: <ShieldCheck size={20} />,     path: '/platform/id-cards/admins',           allowedAxes: ['platform'] },
  { text: 'User Access',      icon: <Users size={20} />,           path: '/platform/id-cards/user-access',      allowedAxes: ['platform'] },

  // --- Infrastructure (Super Admins only — Access & Modules lives here) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure',                       allowedAxes: ['infra'], group: 'Overview' },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/infrastructure/access',                allowedAxes: ['infra'], group: 'Platform' },
  { text: 'Platform Console',   icon: <Database size={20} />,           path: '/dashboard/infrastructure/platform',              allowedAxes: ['infra'], requiredPermissions: ['tenant:view'], group: 'Platform' },
  { text: 'Setup & Customize', icon: <Sparkles size={20} />,            path: '/dashboard/infrastructure/platform/setup',        allowedAxes: ['infra'], requiredPermissions: ['tenant:view'], group: 'Platform' },
  { text: 'R2 Storage',         icon: <Database size={20} />,           path: '/dashboard/infrastructure/platform/storage',      allowedAxes: ['infra'], requiredPermissions: ['tenant:view'], group: 'Platform' },
  { text: 'Platform (legacy)',  icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure/platform/legacy',        allowedAxes: ['infra'] , group: 'Platform (legacy)' },
  { text: 'Institutions',       icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/platform/legacy/institutions', allowedAxes: ['infra'] , group: 'Platform (legacy)' },
  { text: 'Onboard',            icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/platform/legacy/onboard',  allowedAxes: ['infra'] , group: 'Platform (legacy)' },
  { text: 'Catalog',            icon: <Layers size={20} />,             path: '/dashboard/infrastructure/platform/legacy/catalog',  allowedAxes: ['infra'] , group: 'Platform (legacy)' },
  { text: 'Audit ledger',       icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/platform/legacy/audit',    allowedAxes: ['infra'] , group: 'Platform (legacy)' },
  { text: 'Infrastructure',     icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/rooms',                 allowedAxes: ['infra'], requiredPermissions: ['room:view'], group: 'Infrastructure' },
  { text: 'Board Assignment',   icon: <Layers size={20} />,             path: '/dashboard/infrastructure/boards',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'], group: 'Infrastructure' },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/infrastructure/smartboards',            allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'], group: 'Infrastructure' },
  { text: 'Updates',            icon: <Upload size={20} />,             path: '/dashboard/infrastructure/updates',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:manage'], group: 'Infrastructure' },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/infrastructure/notifications',          allowedAxes: ['infra'], requiredPermissions: ['notification:send'], group: 'Infrastructure' },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/infrastructure/resources',              allowedAxes: ['infra'], group: 'Infrastructure' },
  { text: 'Storage',            icon: <Database size={20} />,           path: '/dashboard/infrastructure/storage',                 allowedAxes: ['infra'], group: 'Infrastructure' },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/infrastructure/timetable',              allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/infrastructure/calendar',               allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Exam Sessions',      icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/exam-sessions',          allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Exam Series',        icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/exam-series',            allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Authority Docs',     icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/authority-documents',    allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Schedules',          icon: <Clock size={20} />,              path: '/dashboard/infrastructure/scheduled-actions',      allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/infrastructure/slot-definitions',       allowedAxes: ['infra'], group: 'Schedule' },
  { text: 'Planning Grids',     icon: <Layers size={20} />,             path: '/dashboard/infrastructure/planning-grids',         allowedAxes: ['infra'] , group: 'Schedule' },
  { text: 'Security',           icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/security',               allowedAxes: ['infra'], requiredPermissions: ['audit:view'], group: 'Security' },

  // --- Academic (Admins) — grouped batches, one category per edge line ---
  { text: 'ID Cards',           icon: <CreditCard size={20} />,         path: '/dashboard/academic/id-cards',                    allowedAxes: ['academic'] , group: 'ID Cards' },
  { text: 'RFID Credentials',   icon: <Radio size={20} />,              path: '/dashboard/academic/rfid',                        allowedAxes: ['academic'] , group: 'ID Cards' },
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/academic',                              allowedAxes: ['academic'], group: 'Overview' },
  { text: 'Institution Settings', icon: <Sparkles size={20} />, path: '/dashboard/academic/settings', allowedAxes: ['academic'], requiredPermissions: ['academic:view'], group: 'Setup' },
  { text: 'Structure', icon: <Layers size={20} />, path: '/dashboard/academic/structure', allowedAxes: ['academic'], requiredPermissions: ['academic:view'], group: 'Setup' },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/academic/access',                       allowedAxes: ['academic'], requiredPermissions: ['user:view'], group: 'Setup' },
  { text: 'Classes',            icon: <BookOpen size={20} />,           path: '/dashboard/academic/classes',                      allowedAxes: ['academic'], module: 'attendance_core', group: 'Setup' },
  { text: 'Academics', icon: <Award size={20} />, path: '/dashboard/academic/academics', allowedAxes: ['academic'], requiredPermissions: ['academic:view'], group: 'Setup' },
  { text: 'Faculty',            icon: <UserSquare2 size={20} />,        path: '/dashboard/academic/faculty',                      allowedAxes: ['academic'], requiredPermissions: ['faculty:view'], group: 'Setup' },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/academic/curriculum',                   allowedAxes: ['academic'], requiredPermissions: ['curriculum:view'], module: 'syllabus', group: 'Setup' },
  { text: 'Admissions', icon: <FilePlus2 size={20} />, path: '/dashboard/academic/admissions', allowedAxes: ['academic'], requiredPermissions: ['admission:submit'], group: 'Admissions' },
  { text: 'New admission', icon: <FilePlus2 size={20} />, path: '/dashboard/academic/admissions/new', allowedAxes: ['academic'], requiredPermissions: ['admission:submit'], group: 'Admissions' },
  { text: 'Workflow', icon: <GitBranch size={20} />, path: '/dashboard/academic/workflow', allowedAxes: ['academic'], requiredPermissions: ['workflow:view'], group: 'Admissions' },
  { text: 'Documents', icon: <FileText size={20} />, path: '/dashboard/academic/documents', allowedAxes: ['academic'], requiredPermissions: ['workflow:view'], group: 'Admissions' },
  { text: 'Employees', icon: <Users size={20} />, path: '/dashboard/academic/employees', allowedAxes: ['academic'], requiredPermissions: ['employee:view'], group: 'Employees' },
  { text: 'Manage Employees', icon: <Users size={20} />, path: '/dashboard/academic/employees/manage', allowedAxes: ['academic'], requiredPermissions: ['employee:view'], group: 'Employees' },
  { text: 'Students',           icon: <Users size={20} />,              path: '/dashboard/academic/students',                     allowedAxes: ['academic'], requiredPermissions: ['student:view'], group: 'Students & lifecycle' },
  { text: 'Progression', icon: <GraduationCap size={20} />, path: '/dashboard/academic/progression', allowedAxes: ['academic'], requiredPermissions: ['promotion:approve'], group: 'Students & lifecycle' },
  { text: 'Withdrawal', icon: <UserX size={20} />, path: '/dashboard/academic/withdrawal', allowedAxes: ['academic'], requiredPermissions: ['withdrawal:view'], group: 'Students & lifecycle' },
  { text: 'Exit / TC', icon: <FileBadge size={20} />, path: '/dashboard/academic/transfers', allowedAxes: ['academic'], requiredPermissions: ['tc:submit'], group: 'Students & lifecycle' },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/academic/attendance',                   allowedAxes: ['academic'], requiredPermissions: ['attendance:view'], group: 'Students & lifecycle' },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/academic/timetable',                    allowedAxes: ['academic'], group: 'Schedule' },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/academic/calendar',                     allowedAxes: ['academic'], group: 'Schedule' },
  { text: 'Schedules',          icon: <Clock size={20} />,              path: '/dashboard/academic/scheduled-actions',            allowedAxes: ['academic'], group: 'Schedule' },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/academic/slot-definitions',             allowedAxes: ['academic'], group: 'Schedule' },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/academic/sessions',                     allowedAxes: ['academic'], requiredPermissions: ['session:view'], group: 'Schedule' },
  { text: 'Planning Grids',     icon: <Layers size={20} />,             path: '/dashboard/academic/planning-grids',               allowedAxes: ['academic'] , group: 'Schedule' },
  { text: 'Exams', icon: <ClipboardCheck size={20} />, path: '/dashboard/academic/exams', allowedAxes: ['academic'], requiredPermissions: ['exam:view'], group: 'Exams' },
  { text: 'Examination Management', icon: <FileText size={20} />, path: '/dashboard/examinations', allowedAxes: ['academic'], requiredResolvedPermissions: ['exam:template_manage', 'exam:paper_manage', 'exam:paper_assign', 'exam:paper_review', 'exam:paper_contribute'], module: 'examinations', group: 'Exams' },
  { text: 'Exam Sessions',      icon: <CalendarClock size={20} />,      path: '/dashboard/academic/exam-sessions',                allowedAxes: ['academic'], group: 'Exams' },
  { text: 'Exam Series',        icon: <CalendarClock size={20} />,      path: '/dashboard/academic/exam-series',                  allowedAxes: ['academic'], group: 'Exams' },
  { text: 'Authority Docs',     icon: <CalendarClock size={20} />,      path: '/dashboard/academic/authority-documents',          allowedAxes: ['academic'], group: 'Exams' },
  { text: 'Fees', icon: <Wallet size={20} />, path: '/dashboard/academic/fees', allowedAxes: ['academic'], requiredPermissions: ['fee:view'], group: 'Money & reports' },
  { text: 'Report Catalog', icon: <Table2 size={20} />, path: '/dashboard/academic/report-catalog', allowedAxes: ['academic'], requiredPermissions: ['report:view'], group: 'Money & reports' },
  { text: 'Reports',            icon: <FileSpreadsheet size={20} />,    path: '/dashboard/academic/reports',                      allowedAxes: ['academic'], requiredPermissions: ['report:view'], group: 'Money & reports' },
  { text: 'Messaging', icon: <MessageSquare size={20} />, path: '/dashboard/academic/messaging', allowedAxes: ['academic'], requiredPermissions: ['notification:view'], group: 'Communication & admin' },
  { text: 'Discipline', icon: <ShieldAlert size={20} />, path: '/dashboard/academic/discipline', allowedAxes: ['academic'], requiredPermissions: ['discipline:view'], group: 'Communication & admin' },
  { text: 'Transport', icon: <Bus size={20} />, path: '/dashboard/academic/transport', allowedAxes: ['academic'], group: 'Communication & admin' },
  { text: 'Integrations', icon: <KeyRound size={20} />, path: '/dashboard/academic/integrations', allowedAxes: ['academic'], requiredPermissions: ['integration:view'], group: 'Communication & admin' },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/academic/smartboards',                  allowedAxes: ['academic'], requiredPermissions: ['smartboard:view'], module: 'smartboard', group: 'Communication & admin' },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/academic/leave',                        allowedAxes: ['academic'], requiredPermissions: ['leave:approve'], module: 'leaves', group: 'Communication & admin' },

  // --- Faculty Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/faculty',                               allowedAxes: ['faculty'], group: 'Overview' },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/faculty/access',                        allowedAxes: ['faculty'], group: 'Overview' },
  { text: 'My Students',        icon: <Users size={20} />,              path: '/dashboard/faculty/students',                      allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/faculty/curriculum',                    allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/faculty/timetable',                     allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/faculty/sessions',                      allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/attendance',                    allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Absentees',          icon: <UserX size={20} />,              path: '/dashboard/faculty/absentees',                     allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Exam Papers',        icon: <FileText size={20} />,           path: '/dashboard/faculty/exam-papers',                   allowedAxes: ['faculty'], requiredResolvedPermissions: ['exam:paper_contribute'], module: 'examinations', group: 'Teaching' },
  { text: 'My Resources',       icon: <FileUp size={20} />,             path: '/dashboard/faculty/resources',                     allowedAxes: ['faculty'], group: 'Teaching' },
  { text: 'Apply Leave',        icon: <CalendarClock size={20} />,      path: '/dashboard/faculty/leave',                         allowedAxes: ['faculty'], group: 'Personal' },
  { text: 'My SmartBoard',      icon: <Monitor size={20} />,            path: '/dashboard/faculty/pin',                           allowedAxes: ['faculty'], group: 'Personal' },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/reports',                       allowedAxes: ['faculty'], group: 'Personal' },
  { text: 'Support',             icon: <HelpCircle size={20} />,          path: '/dashboard/faculty/support',                       allowedAxes: ['faculty'], group: 'Personal' },

  // --- Student Self-Service ---
  { text: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/dashboard/student', allowedAxes: ['student'], group: 'Overview' },
  { text: 'Access & Modules', icon: <KeyRound size={20} />, path: '/dashboard/student/access', allowedAxes: ['student'], group: 'Overview' },
  { text: 'Curriculum', icon: <BookOpen size={20} />, path: '/dashboard/student/curriculum', allowedAxes: ['student'], group: 'Learning' },
  { text: 'Resources', icon: <FileUp size={20} />, path: '/dashboard/student/resources', allowedAxes: ['student'], group: 'Learning' },
  { text: 'Timetable', icon: <Calendar size={20} />, path: '/dashboard/student/timetable', allowedAxes: ['student'], group: 'Learning' },
  { text: 'Attendance', icon: <BarChart3 size={20} />, path: '/dashboard/student/attendance', allowedAxes: ['student'], group: 'Learning' },
  { text: 'Progress', icon: <BarChart3 size={20} />, path: '/dashboard/student/progress', allowedAxes: ['student'], group: 'Learning' },
  { text: 'Apply Leave', icon: <CalendarClock size={20} />, path: '/dashboard/student/leave', allowedAxes: ['student'], group: 'Personal' },
  { text: 'Notifications', icon: <Bell size={20} />, path: '/dashboard/student/notifications', allowedAxes: ['student'], group: 'Personal' },

  // --- HOD (Head of Department) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/hod',                                   allowedAxes: ['hod'], group: 'Overview' },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/hod/access',                            allowedAxes: ['hod'], group: 'Overview' },
  { text: 'Department Students',icon: <Users size={20} />,              path: '/dashboard/hod/students',                          allowedAxes: ['hod'], requiredPermissions: ['student:view'], group: 'Department' },
  { text: 'Department Faculty', icon: <UserSquare2 size={20} />,        path: '/dashboard/hod/faculty',                           allowedAxes: ['hod'], requiredPermissions: ['faculty:view'], group: 'Department' },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/hod/curriculum',                        allowedAxes: ['hod'], requiredPermissions: ['curriculum:view'], group: 'Department' },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,      path: '/dashboard/hod/allocation',                        allowedAxes: ['hod'], group: 'Department' },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/hod/leave',                             allowedAxes: ['hod'], requiredPermissions: ['leave:approve'], group: 'Operations' },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/hod/sessions',                          allowedAxes: ['hod'], requiredPermissions: ['session:view'], group: 'Operations' },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/hod/reports',                           allowedAxes: ['hod'], requiredPermissions: ['report:view'], group: 'Operations' },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/hod/timetable',                         allowedAxes: ['hod'], group: 'Operations' },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/hod/calendar',                          allowedAxes: ['hod'], group: 'Operations' },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/hod/notifications',                     allowedAxes: ['hod'], requiredPermissions: ['notification:send'], group: 'Communication' },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/hod/smartboards',                       allowedAxes: ['hod'], requiredPermissions: ['smartboard:view'], group: 'Communication' },

  // --- Principal / Oversight ---
  { text: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/dashboard/oversight', allowedAxes: ['oversight'], group: 'Overview' },
  { text: 'Access & Modules', icon: <KeyRound size={20} />, path: '/dashboard/oversight/access', allowedAxes: ['oversight'], group: 'Overview' },
  { text: 'All Departments', icon: <Building2 size={20} />, path: '/dashboard/oversight/departments', allowedAxes: ['oversight'], requiredPermissions: ['department:view'], group: 'Institution' },
  { text: 'All Faculty', icon: <UserSquare2 size={20} />, path: '/dashboard/oversight/faculty', allowedAxes: ['oversight'], requiredPermissions: ['faculty:view'], group: 'Institution' },
  { text: 'All Students', icon: <Users size={20} />, path: '/dashboard/oversight/students', allowedAxes: ['oversight'], requiredPermissions: ['student:view'], group: 'Institution' },
  { text: 'Classes', icon: <Layers size={20} />, path: '/dashboard/oversight/classes', allowedAxes: ['oversight'], group: 'Institution' },
  { text: 'Curriculum', icon: <BookOpen size={20} />, path: '/dashboard/oversight/curriculum', allowedAxes: ['oversight'], requiredPermissions: ['curriculum:view'], group: 'Institution' },
  { text: 'Allocation', icon: <ClipboardList size={20} />, path: '/dashboard/oversight/allocation', allowedAxes: ['oversight'], group: 'Institution' },
  { text: 'Leave Approvals', icon: <CalendarClock size={20} />, path: '/dashboard/oversight/leave', allowedAxes: ['oversight'], requiredPermissions: ['leave:approve'], group: 'Operations' },
  { text: 'Sessions', icon: <History size={20} />, path: '/dashboard/oversight/sessions', allowedAxes: ['oversight'], requiredPermissions: ['session:view'], group: 'Operations' },
  { text: 'Reports', icon: <BarChart3 size={20} />, path: '/dashboard/oversight/reports', allowedAxes: ['oversight'], requiredPermissions: ['report:view'], group: 'Operations' },
  { text: 'Calendar', icon: <CalendarDays size={20} />, path: '/dashboard/oversight/calendar', allowedAxes: ['oversight'], group: 'Operations' },
  { text: 'Security Events', icon: <Fingerprint size={20} />, path: '/dashboard/oversight/security', allowedAxes: ['oversight'], requiredPermissions: ['audit:view'], group: 'Oversight' },
  { text: 'Push Notifications', icon: <Bell size={20} />, path: '/dashboard/oversight/notifications', allowedAxes: ['oversight'], requiredPermissions: ['notification:send'], group: 'Oversight' },
  { text: 'SmartBoards', icon: <Monitor size={20} />, path: '/dashboard/oversight/smartboards', allowedAxes: ['oversight'], requiredPermissions: ['smartboard:view'], group: 'Oversight' },
]

interface LayoutProps {
  children?: React.ReactNode
}


/**
 * Small in-content spinner — sidebar and appbar are completely unaffected.
 * Delayed 250ms: cached lazy chunks resolve near-instantly, and swapping
 * straight to a spinner made every navigation feel like a full refresh.
 * Only the content area ever shows this; the shell stays put.
 */
const ContentLoader = () => {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), 250)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '60vh',
        width: '100%',
      }}
    >
      {show && <CircularProgress color="primary" size={36} thickness={4} />}
    </Box>
  )
}

/**
 * Universal screen search — type to jump to any screen in the current
 * workspace (powered by the same permission/module-filtered route list as
 * the sidebar). Ctrl/Cmd+K focuses it from anywhere.
 */
function UniversalSearch({ routes, onNavigate }: { routes: SidebarRoute[]; onNavigate: (path: string) => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pool = q
      ? routes.filter((r) => r.text.toLowerCase().includes(q) || (r.group ?? '').toLowerCase().includes(q))
      : routes
    return pool.slice(0, 8)
  }, [query, routes])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const go = (path: string) => {
    onNavigate(path)
    setOpen(false)
    setQuery('')
  }

  return (
    <Box sx={{ position: 'relative', display: { xs: 'none', md: 'block' }, mr: 0.5 }}>
      <TextField
        size="small"
        inputRef={inputRef}
        value={query}
        placeholder="Search screens…  Ctrl+K"
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActiveIdx(0) }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, results.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)) }
          else if (e.key === 'Enter' && results[activeIdx]) { go(results[activeIdx].path) }
          else if (e.key === 'Escape') { setOpen(false) }
        }}
        sx={{ width: 230, '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem', height: 36, bgcolor: 'action.hover' } }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search size={15} />
              </InputAdornment>
            ),
          },
        }}
      />
      {open && (
        <Box
          sx={{
            position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 300, zIndex: 1300,
            bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 2,
            boxShadow: 3, maxHeight: 340, overflowY: 'auto', p: 0.75,
          }}
        >
          {results.length === 0 ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', p: 1.5 }}>
              No screens match “{query}”
            </Typography>
          ) : results.map((r, i) => (
            <Box
              key={r.path}
              onMouseDown={(e) => { e.preventDefault(); go(r.path) }}
              onMouseEnter={() => setActiveIdx(i)}
              sx={{
                display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 0.9, borderRadius: 1.5,
                cursor: 'pointer', bgcolor: i === activeIdx ? 'action.hover' : 'transparent',
              }}
            >
              <Box sx={{ color: 'text.secondary', display: 'flex', flexShrink: 0 }}>{r.icon}</Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: i === activeIdx ? 700 : 500, color: 'text.primary' }}>{r.text}</Typography>
                {r.group && <Typography variant="caption" color="text.secondary">{r.group}</Typography>}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readSidebarCollapsed)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false)
  const [isNotificationFullScreen, setIsNotificationFullScreen] = useState(false)
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const { mode, toggleTheme } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role, avatarUrl } = useAuthStore()
  const isConnected = useApiHeartbeat()
  const { data: myCaps } = useCapabilities(role !== 'super_admin')

  // Super Admin uses the same layout shell as the institution admin. Platform
  // routes get their own axis so the sidebar shows platform navigation instead
  // of the infra tenant items.
  const isPlatformAxis = location.pathname.startsWith('/platform/id-cards')
  const effectiveAxis = useEffectiveAxis()
  const currentAxis = isPlatformAxis ? 'platform' : effectiveAxis
  const storedPermissions = useAuthStore((s) => s.permissions)
  // Faculty, Admin (academic) and Platform keep their sidebars persistently
  // expanded (15rem) — other axes keep the collapsible icon rail (3.05rem).
  const isFacultyAxis = currentAxis === 'faculty'
  const isPersistentAxis = isFacultyAxis || currentAxis === 'academic' || currentAxis === 'platform'
  const baseSidebarWidth = isPersistentAxis ? '15rem' : '3.05rem'
  const sidebarWidth = sidebarCollapsed ? '0px' : baseSidebarWidth
  // Toggle the sidebar and remember the choice, so a later remount restores the
  // same expanded/collapsed layout instead of falling back to the default.
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((previous) => {
      const next = !previous
      persistSidebarCollapsed(next)
      return next
    })
  }
  const { data: meContext, isLoading: meLoading, isError: meError, refetch: refetchMe } = useMeContext()
  // Resolved permissions are the single authorization source. The store holds
  // the same resolved set (from /auth/permissions) and only bridges first paint.
  const permissions = meContext?.permissions ?? storedPermissions
  // An Examination Branch identity keeps its own Profile route. The academic
  // profile URL sits under the academic dashboard entry and inherits its
  // `report:view` requirement, which an Exam user does not hold.
  const profilePath = isExamRole(permissions)
    ? '/dashboard/examinations/profile'
    : currentAxis === 'infra'
      ? '/dashboard/infrastructure/profile'
      : currentAxis === 'academic'
        ? '/dashboard/academic/profile'
        : `/dashboard/${currentAxis}/profile`
  // Only the platform operator bypasses tenant permission checks. A tenant
  // role must never be privileged merely because its legacy users.role is
  // "admin" (e.g. an institution-defined exam_cell role).
  const isPlatformOperator = role === 'super_admin'
  const orgUnits = useMyOrgUnits()
  const supportSessions = useActiveSupportSessions(role === 'super_admin')
  const [activeScope, setActiveScopeState] = useState<string>(getActiveScope() ?? '')
  useEffect(() => {
    const sync = () => setActiveScopeState(getActiveScope() ?? '')
    window.addEventListener('ia_scope_changed', sync)
    return () => window.removeEventListener('ia_scope_changed', sync)
  }, [])
  // New page, fresh top: without this the content area kept the previous
  // page's scroll position, which reads as a jarring full-screen jump.
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [location.pathname])
  // A pure Examination Branch identity has no generic academic dashboard. If
  // it reaches the academic index (stale session, bookmark, manual URL), send
  // it to its own workspace instead of rendering the institution dashboard.
  // The login and root redirects already do this; this closes the last gap.
  useEffect(() => {
    if (isExamRole(permissions) && location.pathname === '/dashboard/academic') {
      navigate('/dashboard/examinations', { replace: true })
    }
  }, [permissions, location.pathname, navigate])
  // Memoized: a fresh array identity every render made the sidebar re-render
  // (and flicker) on unrelated layout state changes such as heartbeats.
  const accessibleRoutes = useMemo(() => {
    const activeModules = new Set(meContext?.modules ?? [])
    const routes = masterSidebarConfig.filter((r) => {
    if (
      !canSeeNavItem(r, {
        axis: currentAxis,
        permissions,
        modules: Array.from(activeModules),
        isPlatformOperator,
      })
    ) {
      return false
    }
    // Capability projection (platform toggles): hide items whose mapped
    // capability was switched off for this persona. Unmapped items stay.
    if (r.requiredPermissions && myCaps) {
      const caps = new Set(myCaps.capabilities ?? [])
      if (!r.requiredPermissions.every((p) => capabilityAllowed(p, caps))) return false
    }
    // Module projection (platform toggles): a bought-off module hides its page.
    if (r.module && myCaps) {
      if (!(myCaps.modules ?? []).includes(r.module)) return false
    }
    // A module the tenant did not buy must not appear in the navigation.
    // When the context endpoint is unavailable, keep the previous behaviour
    // rather than hiding the whole product.
    const requiredModule = moduleForPath(r.path)
    if (requiredModule && activeModules.size > 0 && !activeModules.has(requiredModule)) return false
    if (!pathFeatureAllowed(r.path, meContext?.surfaces)) return false
    if (!pathFeatureFlagAllowed(r.path, meContext?.feature_flags)) return false
    if (!pathCapabilityAllowed(r.path, meContext?.capability_denied)) return false
    return true
    })
    // A pure Examination Branch identity keeps its focused workspace. The
    // grouped academic sidebar's generic entries (Dashboard, Calendar, Classes,
    // Transport, ...) are not part of the examination branch surface, so they
    // are hidden for it exactly as they were before the sidebar was grouped.
    // Other academic roles keep the full navigation.
    if (isExamRole(permissions)) {
      return routes.filter((r) => r.path.startsWith('/dashboard/examinations'))
    }
    return routes
  }, [currentAxis, isPlatformOperator, myCaps, meContext, permissions])

  // Only the most specific matching nav item is highlighted. Without this,
  // a parent like ID Cards stays highlighted alongside its child pages.
  const rootDashboardPaths = [
    '/dashboard/academic', '/dashboard/infrastructure', '/dashboard/faculty',
    '/dashboard/student', '/dashboard/hod', '/dashboard/oversight',
  ]
  const matchingNavPaths = accessibleRoutes
    .filter((item) => {
      if (rootDashboardPaths.includes(item.path)) {
        return location.pathname === item.path || location.pathname === `${item.path}/`
      }
      return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
    })
    .map((item) => item.path)
    .sort((a, b) => b.length - a.length)
  const activeNavPath = matchingNavPaths[0] ?? ''

  // The sidebar hides a link without permissions; the outlet must refuse the
  // same page when someone navigates by URL.
  const routePermissions = useMemo(() => {
    const matches = masterSidebarConfig.filter(
      (r) => location.pathname === r.path || location.pathname.startsWith(`${r.path}/`),
    )
    matches.sort((a, b) => b.path.length - a.path.length)
    return matches[0]?.requiredPermissions ?? []
  }, [location.pathname])
  const permissionsAllowed =
    routePermissions.length === 0 ||
    isPlatformOperator ||
    routePermissions.every((p) => permissions.includes(p))

  const routeResolvedPermissions = useMemo(() => {
    const matches = masterSidebarConfig.filter(
      (r) => location.pathname === r.path || location.pathname.startsWith(`${r.path}/`),
    )
    matches.sort((a, b) => b.path.length - a.path.length)
    return matches[0]?.requiredResolvedPermissions ?? []
  }, [location.pathname])
  const resolvedPermissionsAllowed =
    routeResolvedPermissions.length === 0 ||
    isPlatformOperator ||
    routeResolvedPermissions.some((p) => permissions.includes(p))

  // The signed-in person's own Profile is not a module feature. Without this
  // exemption the academic profile URL inherits `/dashboard/academic`'s
  // `report:view` requirement, so an Examination Branch user (who legitimately
  // lacks it) is shown "Page not available" for their own account page.
  const isPersonalProfileRoute = location.pathname.endsWith('/profile')

  // UI-034: distinguish the five gates instead of one generic message, and
  // never treat a failed/unresolved context fetch as "allowed".
  const gateReason = (() => {
    const path = location.pathname
    if (meLoading) return 'loading'
    if (meError || !meContext) return 'context-unavailable'
    if (!pathModuleAllowed(path, meContext.modules)) return 'module'
    if (!pathFeatureAllowed(path, meContext.surfaces)) return 'surface'
    if (!pathFeatureFlagAllowed(path, meContext.feature_flags)) return 'feature-flag'
    if (!pathCapabilityAllowed(path, meContext.capability_denied)) return 'capability'
    // Preserve the any-of resolved-permission gate (e.g. Examination routes
    // that define only requiredResolvedPermissions) alongside the all-of gate.
    if (!permissionsAllowed || !resolvedPermissionsAllowed) return 'permission'
    return null
  })()

  const gateMessage: Record<string, { title: string; body: string }> = {
    'context-unavailable': {
      title: 'Access information unavailable',
      body: 'We could not confirm your institution’s settings. Retry rather than assuming access is denied.',
    },
    module: {
      title: 'Module not enabled',
      body: 'Your institution has not purchased this module. Ask your institution admin to enable it.',
    },
    surface: {
      title: 'Surface switched off',
      body: 'Your institution admin has turned this surface off.',
    },
    'feature-flag': {
      title: 'Feature not enabled',
      body: 'This feature is part of an add-on that is not active for your institution.',
    },
    capability: {
      title: 'Capability disabled',
      body: 'Your platform operator has disabled this capability for your persona.',
    },
    permission: {
      title: 'Permission required',
      body: 'Your role does not include the permission needed for this page.',
    },
  }

  const [drawerNotifications, setDrawerNotifications] = useState<any[]>([])

  const loadDrawerNotifs = () => {
    try {
      if (currentAxis === 'faculty') {
        const raw = localStorage.getItem('ia_faculty_notifications')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      } else if (currentAxis === 'student') {
        const raw = localStorage.getItem('ia_student_notifications')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      } else {
        const raw = localStorage.getItem('ia_notifications_store')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      }
    } catch (e) {
      console.error('Failed to load drawer notifications', e)
    }

    setDrawerNotifications([
      { id: '1', title: 'Mid-Term Exam Schedule Released', message: 'The mid-term exam schedule has been published for all departments.', time: '2m ago', priority: 'P2' },
      { id: '2', title: 'SmartBoard Firmware Update v2.4.1', message: 'System maintenance scheduled on Saturday 2:00 AM – 4:00 AM.', time: '1d ago', priority: 'P3' },
      { id: '3', title: 'Severe Weather Warning', message: 'All evening laboratories are suspended due to heavy rain advisory.', time: '3d ago', priority: 'P1' }
    ])
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDrawerNotifs()
    window.addEventListener('ia_notifications_updated', loadDrawerNotifs)
    window.addEventListener('ia_faculty_notifications_updated', loadDrawerNotifs)
    window.addEventListener('ia_student_notifications_updated', loadDrawerNotifs)
    window.addEventListener('storage', loadDrawerNotifs)
    return () => {
      window.removeEventListener('ia_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('ia_faculty_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('ia_student_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('storage', loadDrawerNotifs)
    }
  }, [currentAxis])

  const handleDrawerToggle = () => setMobileOpen(!mobileOpen)
  const handleProfileClick = (e: React.MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)
  const handleProfileClose = () => setAnchorEl(null)

  const handleLogout = async () => {
    handleProfileClose()
    useAuthStore.getState().logout()
    try { await auth.signOut() } catch { /* ignore */ }
    navigate('/login')
  }

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ px: { xs: 2, sm: 1.5, md: 3 }, py: 2, justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box component="img" src={logoSquare} alt="Logo" sx={{ width: 36, height: 36, objectFit: 'contain', flexShrink: 0 }} />
          <Typography
            variant="h6"
            sx={{
              fontWeight: 900,
              color: theme.palette.primary.main,
              letterSpacing: '-0.04em',
              fontSize: '1.25rem',
            }}
          >
            IntelliAttend
          </Typography>
        </Box>
      </Toolbar>
      <Divider />

      {user && (
        <>
          <Box
            onClick={handleProfileClick}
            sx={{
              px: 2.5,
              py: 1.5,
              mx: 1.5,
              my: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              cursor: 'pointer',
              borderRadius: 3,
              bgcolor: alpha(theme.palette.divider, 0.04),
              border: `1px solid ${theme.palette.divider}`,
              // no transition
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08) },
            }}
          >
            <Avatar src={avatarUrl || undefined} sx={{ bgcolor: '#14B8A6', color: '#fff', width: 38, height: 38, fontWeight: 700, flexShrink: 0 }}>
              {!avatarUrl && (user.displayName ? user.displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 3) : user.email?.[0].toUpperCase() || 'U')}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                {user.displayName || user.email?.split('@')[0] || 'User'}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.72rem' }}>
                {user.email}
              </Typography>
            </Box>
            <ChevronDown size={16} color={theme.palette.text.secondary} />
          </Box>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleProfileClose}
            transformOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'top' }}
            PaperProps={{
              sx: {
                width: 220, mt: 1, borderRadius: 3,
                boxShadow: theme.palette.mode === 'dark' ? '0 8px 32px rgba(0,0,0,0.6)' : '0 8px 32px rgba(0,0,0,0.1)',
                border: `1px solid ${theme.palette.divider}`,
              },
            }}
          >
            <Box sx={{ px: 2, py: 1.5, mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Signed in as</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{user.email}</Typography>
            </Box>
            {!['faculty', 'platform'].includes(currentAxis) && (
              <MenuItem
                component={Link}
                to={profilePath}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5 }}
              >
                <UserCircle size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>My Profile</Typography>
              </MenuItem>
            )}
            {['infra', 'academic', 'hod', 'oversight'].includes(currentAxis) && (
              <MenuItem
                component={Link}
                to={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5, display: { xs: 'none', sm: 'flex' } }}
              >
                <Settings size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Account Settings</Typography>
              </MenuItem>
            )}
            <Divider sx={{ my: 1 }} />
            <MenuItem onClick={handleLogout} sx={{ py: 1.5, px: 2, gap: 1.5, color: theme.palette.error.main }}>
              <LogOut size={18} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Sign out</Typography>
            </MenuItem>
          </Menu>
        </>
      )}

      <Divider sx={{ mb: 1 }} />

      <List component="div" sx={{ px: 1.5, flexGrow: 1, overflowY: 'auto' }}>
        {accessibleRoutes.map((item, itemIndex) => {
          const isRootDashboard = [
            '/dashboard/academic',
            '/dashboard/infrastructure',
            '/dashboard/faculty',
            '/dashboard/student',
            '/dashboard/hod',
            '/dashboard/oversight'
          ].includes(item.path)

          const isActive = activeNavPath === item.path || (isRootDashboard
            ? location.pathname === item.path || location.pathname === `${item.path}/`
            : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`))

          const isEmergency = item.text === 'Emergency Alert'
          const brandTeal = '#0d9488'
          const defaultColor = isEmergency ? theme.palette.error.main : (theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155')
          const activeBg = isEmergency
            ? alpha(theme.palette.error.main, 0.12)
            : (theme.palette.mode === 'dark' ? alpha(brandTeal, 0.15) : alpha(brandTeal, 0.08))
          const activeColor = isEmergency ? theme.palette.error.main : brandTeal
          const hoverBg = isEmergency
            ? alpha(theme.palette.error.main, 0.18)
            : (isActive ? activeBg : (theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : alpha('#000', 0.04)))

          const showGroupLabel = Boolean(item.group) && accessibleRoutes[itemIndex - 1]?.group !== item.group
          return (
            <React.Fragment key={item.path}>
              {showGroupLabel && (
                <Box sx={{ ml: 1.2, pl: 1.4, pt: 1.4, pb: 0.3, borderLeft: '3px solid', borderColor: (theme) => alpha(theme.palette.primary.main, 0.35) }}>
                  <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>{item.group}</Typography>
                </Box>
              )}
              <ListItem key={`${item.text}-${item.path}`} disablePadding sx={{ mb: 0.4, ml: item.group ? 1.2 : 0, pl: item.group ? 0.4 : 0, borderLeft: item.group ? '3px solid' : 'none', borderColor: (theme) => alpha(theme.palette.primary.main, 0.35) }}>
              <ListItemButton
                component={Link}
                to={item.path}
                aria-label={item.text}
                onClick={() => setMobileOpen(false)}
                sx={{
                  borderRadius: 2,
                  justifyContent: 'flex-start',
                  px: 1.8,
                  py: 0.9,
                  bgcolor: isActive ? activeBg : 'transparent',
                  color: isActive ? activeColor : defaultColor,
                  '&:hover': {
                    bgcolor: hoverBg,
                    color: isActive ? activeColor : (theme.palette.mode === 'dark' ? '#ffffff' : '#0f172a'),
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    color: isActive ? activeColor : (theme.palette.mode === 'dark' ? '#94a3b8' : '#64748b'),
                    minWidth: 34,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    '& svg': {
                      width: 18,
                      height: 18,
                      strokeWidth: isActive ? 2.2 : 1.8
                    }
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontWeight: isActive ? 600 : 500,
                    variant: 'body2',
                    fontSize: '0.86rem',
                    letterSpacing: '-0.01em'
                  }}
                />
              </ListItemButton>
              </ListItem>
            </React.Fragment>
          )
        })}
      </List>

      <Box sx={{ p: 1.5 }}>
        <Divider sx={{ mb: 1, borderColor: border }} />
        {['infra', 'academic', 'hod', 'oversight'].includes(currentAxis) && (
          <ListItem disablePadding sx={{ mb: 0.4 }}>
            <ListItemButton
              component={Link}
              to={currentAxis === 'academic'
                ? '/dashboard/academic/profile'
                : `/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                justifyContent: 'flex-start',
                px: 1.8,
                py: 0.9,
                bgcolor: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                  ? (theme.palette.mode === 'dark' ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.08))
                  : 'transparent',
                color: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                  ? '#0d9488'
                  : (theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155'),
                '&:hover': {
                  bgcolor: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                    ? (theme.palette.mode === 'dark' ? alpha('#0d9488', 0.2) : alpha('#0d9488', 0.12))
                    : (theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : alpha('#000', 0.04)),
                }
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 34,
                  color: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings') ? '#0d9488' : (theme.palette.mode === 'dark' ? '#94a3b8' : '#64748b'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  '& svg': { width: 18, height: 18, strokeWidth: 1.8 }
                }}
              >
                {currentAxis === 'academic' ? <UserCircle size={18} /> : <Settings size={18} />}
              </ListItemIcon>
              <ListItemText
                primary={currentAxis === 'academic' ? 'Profile' : 'Settings'}
                primaryTypographyProps={{
                  variant: 'body2',
                  fontWeight: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings') ? 600 : 500,
                  fontSize: '0.86rem',
                  letterSpacing: '-0.01em'
                }}
              />
            </ListItemButton>
          </ListItem>
        )}
        <ListItem disablePadding>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              borderRadius: 2,
              color: theme.palette.error.main,
              justifyContent: 'flex-start',
              px: 1.8,
              py: 0.9,
              '&:hover': {
                bgcolor: alpha(theme.palette.error.main, 0.08)
              }
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
              <LogOut size={18} />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ variant: 'body2', fontWeight: 600, fontSize: '0.86rem', letterSpacing: '-0.01em' }}
            />
          </ListItemButton>
        </ListItem>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', bgcolor: theme.palette.background.default, minHeight: '100vh', overflow: 'hidden' }}>

      {/* ── Top AppBar — NEVER re-renders on route change ── */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          ml: { xs: 0, sm: sidebarWidth },
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
          zIndex: (t) => t.zIndex.drawer + 1,
          // no transition
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon size={22} />
          </IconButton>
          <IconButton
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            color="inherit"
            edge="start"
            onClick={toggleSidebarCollapsed}
            sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' }, color: 'text.primary' }}
          >
            <MenuIcon size={22} />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, maxW: { xs: 160, sm: 'none' } }}>
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text || 'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, mr: 0.5 }}>
            <UniversalSearch routes={accessibleRoutes} onNavigate={(path) => navigate(path)} />
            {(orgUnits.data?.units?.length ?? 0) > 0 && (
              <Tooltip title="Active organizational scope — the backend re-checks authority for this node">
                <Select
                  size="small"
                  value={activeScope}
                  displayEmpty
                  inputProps={{ 'aria-label': 'Active organizational scope' }}
                  onChange={(e) => {
                    const value = String(e.target.value || '')
                    setActiveScope(value || null)
                    setActiveScopeState(value)
                  }}
                  sx={{ height: 32, minWidth: 140, fontSize: 12, mr: 0.5 }}
                >
                  <MenuItem value="">Institution (all)</MenuItem>
                  {(orgUnits.data?.units ?? []).map((u: any) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.name}{u.bound ? '  ●' : ''}
                    </MenuItem>
                  ))}
                </Select>
              </Tooltip>
            )}
            <NotificationBell onClick={() => setNotificationDrawerOpen(true)} />
            <Tooltip title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}>
              <IconButton aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}
                onClick={toggleTheme} color="inherit" sx={{ color: 'text.secondary', p: { xs: 0.75, sm: 1 } }}>
                {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </IconButton>
            </Tooltip>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: { xs: 0.5, sm: 1 } }}>
              <Box
                sx={{
                  width: 8, height: 8, borderRadius: '50%',
                  bgcolor: isConnected ? '#00A36C' : '#EA5455',
                  boxShadow: isConnected ? '0 0 8px #00A36C' : 'none',
                  // no transition
                  flexShrink: 0
                }}
              />
              <Typography variant="caption" color={isConnected ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600, userSelect: 'none', display: { xs: 'none', sm: 'inline' } }}>
                {isConnected ? 'LIVE SYSTEMS' : 'OFFLINE'}
              </Typography>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>

      {(supportSessions.data?.length ?? 0) > 0 && (
        <Box role="status" sx={{
          flex: '0 0 100%', width: '100%', alignSelf: 'flex-start', order: -1,
          bgcolor: 'warning.main', color: 'warning.contrastText', px: 2, py: 0.75,
          fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1,
          position: 'relative', zIndex: (t) => t.zIndex.drawer + 2,
        }}>
          <span>⚠</span>
          <span>
            BREAK-GLASS SUPPORT SESSION ACTIVE — tenant {supportSessions.data?.[0]?.tenant ?? 'unknown'} ·
            read-only; financial mutations are blocked.
          </span>
        </Box>
      )}

      {/* ── Sidebar — NEVER re-renders on route change ── */}
      <Box component="nav" sx={{ width: { sm: sidebarWidth }, flexShrink: { sm: 0 }, overflow: 'hidden' }}>
        <Drawer
          variant="temporary" open={mobileOpen} onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', sm: 'none' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, border: 'none' } }}
        >
          {drawer}
        </Drawer>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <SessionNavBar 
            routes={accessibleRoutes} 
            userEmail={user?.email || ''} 
            userName={user?.displayName || user?.email?.split('@')[0] || 'User'} 
            onLogout={handleLogout} 
            settingsPath={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
            profilePath={profilePath}
            avatarUrl={avatarUrl}
            persistent={isPersistentAxis}
            hidden={sidebarCollapsed}
            hideBottomNav={currentAxis === 'platform'}
          />
        </Box>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        ref={mainRef}
        sx={{
          flexGrow: 1,
          p: { xs: 1.5, sm: 2.5, md: 3 },
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          position: 'relative',
          height: '100vh',
          overflowY: 'auto',
          overflowX: 'hidden',
          // no transition
        }}
      >
        <Toolbar />
        <Suspense fallback={<ContentLoader />}>
          <Box sx={{ maxWidth: { xs: '100%', xl: 1800 }, mx: 'auto', width: '100%', position: 'relative', zIndex: 1, pb: 4 }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
              >
                <Box>
                  {children ?? (isPersonalProfileRoute || isPlatformOperator || gateReason === null ? <Outlet /> : gateReason === 'loading' ? (
                    <Box p={4}><ContentLoader /></Box>
                  ) : (
                    <Box p={4}>
                      <Typography variant="h6" gutterBottom>
                        {gateMessage[gateReason]?.title ?? 'Page not available'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {gateMessage[gateReason]?.body ?? 'This page is not available for your account.'}
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                        {gateReason === 'context-unavailable' && (
                          <Button variant="contained" onClick={() => void refetchMe()}>Retry</Button>
                        )}
                        <Button variant="outlined" onClick={() => navigate(profilePath)}>Back to dashboard</Button>
                      </Stack>
                    </Box>
                  ))}
                </Box>
              </motion.div>
            </AnimatePresence>
          </Box>
        </Suspense>
      </Box>

      {/* Notification Drawer Panel */}
      <Drawer
        anchor="right"
        open={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: isNotificationFullScreen ? '100%' : 400 }, p: 0, bgcolor: 'background.default', transition: 'width 0.3s ease-in-out' } }}
        sx={{ zIndex: 1400 }}
      >
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Typography variant="h6" fontWeight="bold">Notifications</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title={isNotificationFullScreen ? "Exit Full Screen" : "Full Screen"}>
              <IconButton onClick={() => setIsNotificationFullScreen(!isNotificationFullScreen)} size="small" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                {isNotificationFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Close">
              <IconButton onClick={() => setNotificationDrawerOpen(false)} size="small">
                <LogOut size={20} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <List sx={{ p: 0 }}>
          {drawerNotifications.map((notif, idx) => {
            const priorityColor = notif.priority === 'P1' || notif.priority === 'high'
              ? '#ef4444'
              : notif.priority === 'P2' || notif.priority === 'medium'
              ? '#f59e0b'
              : '#0d9488'

            return (
              <ListItem
                key={notif.id || idx}
                divider
                sx={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  p: 2.5,
                  bgcolor: idx === 0 ? alpha('#0d9488', 0.04) : 'transparent',
                  // no transition
                  '&:hover': { bgcolor: alpha('#0d9488', 0.08) },
                  cursor: 'pointer'
                }}
                onClick={() => {
                  if (currentAxis === 'faculty') {
                    setNotificationDrawerOpen(false)
                    navigate('/dashboard/faculty/notifications')
                  }
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75, width: '100%' }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: priorityColor, flexShrink: 0 }} />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, flexGrow: 1, fontSize: '0.86rem' }} noWrap>
                    {notif.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', flexShrink: 0 }}>
                    {notif.time || 'Recent'}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ ml: 2, fontSize: '0.8rem', lineHeight: 1.4 }}>
                  {notif.message || notif.body}
                </Typography>
              </ListItem>
            )
          })}
          {drawerNotifications.length === 0 && (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No notifications right now.
              </Typography>
            </Box>
          )}
        </List>
        <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', position: 'sticky', bottom: 0 }}>
          <Button
            fullWidth
            variant="outlined"
            onClick={() => {
              setNotificationDrawerOpen(false);
              navigate(`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/notifications`);
            }}
          >
            Manage Notifications
          </Button>
        </Box>
      </Drawer>

    </Box>
  )
}
