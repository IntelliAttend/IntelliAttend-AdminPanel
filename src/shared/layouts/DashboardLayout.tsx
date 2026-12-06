import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useAuthStore } from '@features/auth/store/authStore'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Button,
  Typography,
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
  Database,
  Upload,
  Building2,
  Layers,
  ClipboardList,
  ClipboardCheck,
  UserPlus,
  FileSpreadsheet,
  CalendarClock,
  Maximize2,
  Minimize2,
  UserX,
  HelpCircle,
  ShieldCheck,
  BedDouble,
  Package,
  ShoppingCart,
  TrendingUp,
  Coffee,
  FilePlus2,
  Table2,
  Wallet,
  FileBadge,
  GraduationCap,
  Award,
  ShieldAlert,
  MessageSquare,
  KeyRound,
  Bus,
  Sparkles,
} from 'lucide-react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import logoSquare from '@assets/logo_square.png'
import { SessionNavBar } from '@/components/ui/sidebar'

const drawerWidth = 260

interface SidebarRoute {
  text: string
  icon: React.ReactNode
  path: string
  allowedAxes: string[]
  /** If set, user must have ALL of these permissions to see this route */
  requiredPermissions?: string[]
  /** Contextual kitchen/hostel capabilities from /api/v1/access/me. */
  requiredCapabilities?: string[]
  /** Show the route when at least one of these capabilities is present. */
  requiredCapabilitiesAny?: string[]
  /** Module that must be bought (platform toggle) — hides when not bought */
  module?: string
}

const masterSidebarConfig: SidebarRoute[] = [
  // --- Infrastructure (Super Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure',                       allowedAxes: ['infra'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/infrastructure/access',                allowedAxes: ['infra'] },
  { text: 'Platform Console',   icon: <Database size={20} />,           path: '/dashboard/infrastructure/platform',              allowedAxes: ['infra'], requiredPermissions: ['tenant:view'] },
  { text: 'R2 Storage',         icon: <Database size={20} />,           path: '/dashboard/infrastructure/platform/storage',      allowedAxes: ['infra'], requiredPermissions: ['tenant:view'] },
  { text: 'Setup & Customize', icon: <Sparkles size={20} />,            path: '/dashboard/infrastructure/platform/setup',        allowedAxes: ['infra'], requiredPermissions: ['tenant:view'] },
  { text: 'Platform (legacy)',  icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure/platform/legacy',        allowedAxes: ['infra'] },
  { text: 'Institutions',       icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/platform/legacy/institutions', allowedAxes: ['infra'] },
  { text: 'Onboard',            icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/platform/legacy/onboard',  allowedAxes: ['infra'] },
  { text: 'Catalog',            icon: <Layers size={20} />,             path: '/dashboard/infrastructure/platform/legacy/catalog',  allowedAxes: ['infra'] },
  { text: 'Audit ledger',       icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/platform/legacy/audit',    allowedAxes: ['infra'] },
  { text: 'Infrastructure',     icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/rooms',                 allowedAxes: ['infra'], requiredPermissions: ['room:view'] },
  { text: 'Board Assignment',   icon: <Layers size={20} />,             path: '/dashboard/infrastructure/boards',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'] },
  { text: 'Security',           icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/security',               allowedAxes: ['infra'], requiredPermissions: ['audit:view'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/infrastructure/smartboards',            allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'] },
  { text: 'Updates',            icon: <Upload size={20} />,             path: '/dashboard/infrastructure/updates',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:manage'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/infrastructure/notifications',          allowedAxes: ['infra'], requiredPermissions: ['notification:send'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/infrastructure/timetable',              allowedAxes: ['infra'] },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/infrastructure/calendar',               allowedAxes: ['infra'] },
  { text: 'Exam Sessions',      icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/exam-sessions',          allowedAxes: ['infra'] },
  { text: 'Exam Series',        icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/exam-series',            allowedAxes: ['infra'] },
  { text: 'Authority Docs',     icon: <CalendarClock size={20} />,      path: '/dashboard/infrastructure/authority-documents',    allowedAxes: ['infra'] },
  { text: 'Schedules',          icon: <Clock size={20} />,              path: '/dashboard/infrastructure/scheduled-actions',      allowedAxes: ['infra'] },
  { text: 'Planning Grids',     icon: <Layers size={20} />,             path: '/dashboard/infrastructure/planning-grids',         allowedAxes: ['infra'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/infrastructure/slot-definitions',       allowedAxes: ['infra'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/infrastructure/resources',              allowedAxes: ['infra'] },
  { text: 'Storage',            icon: <Database size={20} />,           path: '/dashboard/infrastructure/storage',                 allowedAxes: ['infra'] },

  // --- Academic (Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/academic',                              allowedAxes: ['academic'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/academic/access',                       allowedAxes: ['academic'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/academic/smartboards',                  allowedAxes: ['academic'], requiredPermissions: ['smartboard:view'], module: 'smartboard' },
  { text: 'Classes',            icon: <BookOpen size={20} />,           path: '/dashboard/academic/classes',                      allowedAxes: ['academic'], module: 'attendance_core' },
  { text: 'Students',           icon: <Users size={20} />,              path: '/dashboard/academic/students',                     allowedAxes: ['academic'], requiredPermissions: ['student:view'] },
    { text: 'Admissions', icon: <FilePlus2 size={20} />, path: '/dashboard/academic/admissions', allowedAxes: ['academic'], requiredPermissions: ['admission:submit'] },
    { text: 'Fees', icon: <Wallet size={20} />, path: '/dashboard/academic/fees', allowedAxes: ['academic'], requiredPermissions: ['fee:view'] },
    { text: 'Report Catalog', icon: <Table2 size={20} />, path: '/dashboard/academic/report-catalog', allowedAxes: ['academic'], requiredPermissions: ['report:view'] },
    { text: 'Exams', icon: <ClipboardCheck size={20} />, path: '/dashboard/academic/exams', allowedAxes: ['academic'], requiredPermissions: ['exam:view'] },
    { text: 'Transfers', icon: <FileBadge size={20} />, path: '/dashboard/academic/transfers', allowedAxes: ['academic'], requiredPermissions: ['tc:submit'] },
    { text: 'Progression', icon: <GraduationCap size={20} />, path: '/dashboard/academic/progression', allowedAxes: ['academic'], requiredPermissions: ['promotion:approve'] },
    { text: 'Academics', icon: <Award size={20} />, path: '/dashboard/academic/academics', allowedAxes: ['academic'], requiredPermissions: ['academic:view'] },
    { text: 'Discipline', icon: <ShieldAlert size={20} />, path: '/dashboard/academic/discipline', allowedAxes: ['academic'], requiredPermissions: ['discipline:view'] },
    { text: 'Messaging', icon: <MessageSquare size={20} />, path: '/dashboard/academic/messaging', allowedAxes: ['academic'], requiredPermissions: ['notification:view'] },
    { text: 'Transport', icon: <Bus size={20} />, path: '/dashboard/academic/transport', allowedAxes: ['academic'] },
    { text: 'Integrations', icon: <KeyRound size={20} />, path: '/dashboard/academic/integrations', allowedAxes: ['academic'], requiredPermissions: ['integration:view'] },
  { text: 'Faculty',            icon: <UserSquare2 size={20} />,        path: '/dashboard/academic/faculty',                      allowedAxes: ['academic'], requiredPermissions: ['faculty:view'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/academic/curriculum',                   allowedAxes: ['academic'], requiredPermissions: ['curriculum:view'], module: 'syllabus' },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/academic/timetable',                    allowedAxes: ['academic'] },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/academic/calendar',                     allowedAxes: ['academic'] },
  { text: 'Exam Sessions',      icon: <CalendarClock size={20} />,      path: '/dashboard/academic/exam-sessions',                allowedAxes: ['academic'] },
  { text: 'Exam Series',        icon: <CalendarClock size={20} />,      path: '/dashboard/academic/exam-series',                  allowedAxes: ['academic'] },
  { text: 'Authority Docs',     icon: <CalendarClock size={20} />,      path: '/dashboard/academic/authority-documents',          allowedAxes: ['academic'] },
  { text: 'Schedules',          icon: <Clock size={20} />,              path: '/dashboard/academic/scheduled-actions',            allowedAxes: ['academic'] },
  { text: 'Planning Grids',     icon: <Layers size={20} />,             path: '/dashboard/academic/planning-grids',               allowedAxes: ['academic'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/academic/slot-definitions',             allowedAxes: ['academic'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/academic/sessions',                     allowedAxes: ['academic'], requiredPermissions: ['session:view'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/academic/attendance',                   allowedAxes: ['academic'], requiredPermissions: ['attendance:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/academic/leave',                        allowedAxes: ['academic'], module: 'leaves' },
  { text: 'Reports',            icon: <FileSpreadsheet size={20} />,    path: '/dashboard/academic/reports',                      allowedAxes: ['academic'], requiredPermissions: ['report:view'] },
  { text: 'Role Assignments',   icon: <ShieldCheck size={20} />,        path: '/dashboard/academic/role-assignments',              allowedAxes: ['academic'], requiredPermissions: ['user:update'] },

  // --- Hostel seat inventory (warden) ---
  { text: 'Overview',           icon: <BedDouble size={20} />,          path: '/dashboard/hostel',                                allowedAxes: ['hostel'] },
  { text: 'Masters',            icon: <ClipboardList size={20} />,      path: '/dashboard/hostel/masters',                        allowedAxes: ['hostel'] },
  { text: 'Availability',       icon: <BarChart3 size={20} />,          path: '/dashboard/hostel/availability',                   allowedAxes: ['hostel'] },
  { text: 'Allocations',        icon: <History size={20} />,            path: '/dashboard/hostel/allocations',                    allowedAxes: ['hostel'] },
  { text: 'Joining Package',    icon: <ShoppingCart size={20} />,       path: '/dashboard/hostel/joining',                       allowedAxes: ['hostel'] },
  { text: 'Attendance',         icon: <ClipboardCheck size={20} />,     path: '/dashboard/hostel/attendance',                    allowedAxes: ['hostel'] },
  { text: 'Guest Beds',         icon: <UserPlus size={20} />,           path: '/dashboard/hostel/guests',                        allowedAxes: ['hostel'] },

  // --- Hostel kitchen, food inventory & consumption ---
  { text: 'Kitchen Overview',   icon: <LayoutDashboard size={20} />,   path: '/dashboard/kitchen',                                allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.view'] },
  { text: 'Sessions',           icon: <Coffee size={20} />,             path: '/dashboard/kitchen/snacks',                         allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.view', 'kitchen.menu.manage', 'kitchen.recipe.manage'] },
  { text: 'Kitchen Masters',    icon: <ClipboardList size={20} />,      path: '/dashboard/kitchen/masters',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.ingredient.manage'] },
  { text: 'Members & Counts',   icon: <Users size={20} />,              path: '/dashboard/kitchen/members',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.member.manage', 'kitchen.view'] },
  { text: 'Menus',              icon: <BookOpen size={20} />,           path: '/dashboard/kitchen/menus',                          allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.menu.manage', 'kitchen.view'] },
  { text: 'Recipes',            icon: <Package size={20} />,            path: '/dashboard/kitchen/recipes',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.recipe.manage', 'kitchen.view'] },
  { text: 'Daily Planning',     icon: <TrendingUp size={20} />,         path: '/dashboard/kitchen/planning',                       allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.plan.manage', 'kitchen.plan.approve', 'kitchen.view'] },
  { text: 'Stock & Ledger',     icon: <Database size={20} />,           path: '/dashboard/kitchen/stock',                          allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.stock.view'] },
  { text: 'Purchases',          icon: <ShoppingCart size={20} />,       path: '/dashboard/kitchen/purchases',                      allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.purchase.manage', 'kitchen.purchase.approve', 'kitchen.view'] },
  { text: 'Kitchen Operations', icon: <FileUp size={20} />,             path: '/dashboard/kitchen/operations',                     allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.issue.post', 'kitchen.consumption.post', 'kitchen.wastage.post', 'kitchen.view'] },
  { text: 'Reports & Audit',    icon: <FileSpreadsheet size={20} />,    path: '/dashboard/kitchen/reports',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.report.view'] },

  // --- Accounts management ---
  { text: 'Accounts Overview',  icon: <LayoutDashboard size={20} />,   path: '/dashboard/accounts',                               allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.view', 'accounts.dashboard.view'] },
  { text: 'Chart of Accounts',  icon: <ClipboardList size={20} />,      path: '/dashboard/accounts/chart',                         allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.ledger.manage'] },
  { text: 'Vouchers',           icon: <FileUp size={20} />,             path: '/dashboard/accounts/vouchers',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.view', 'accounts.voucher.create', 'accounts.voucher.approve'] },
  { text: 'Manage Vouchers',    icon: <FileSpreadsheet size={20} />,   path: '/dashboard/accounts/vouchers/manage',                allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.view'] },
  { text: 'Voucher Entry',      icon: <FilePlus2 size={20} />,          path: '/dashboard/accounts/vouchers/entry',                allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.voucher.create'] },
  { text: 'General Ledger',     icon: <Database size={20} />,           path: '/dashboard/accounts/ledger',                        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.ledger.manage', 'accounts.view'] },
  { text: 'Vehicles & Expenses', icon: <Bus size={20} />,               path: '/dashboard/accounts/vehicles',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.vehicle-expense.manage', 'accounts.vehicle-expense.approve'] },
  { text: 'Vehicle Expense Entry', icon: <Bus size={20} />,             path: '/dashboard/accounts/vehicle-expenses',             allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.vehicle-expense.view', 'accounts.vehicle-expense.create', 'accounts.vehicle-expense.manage'] },
  { text: 'Fuel Register',      icon: <TrendingUp size={20} />,         path: '/dashboard/accounts/fuel',                          allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.manage', 'accounts.fuel.approve'] },
  { text: 'Fuel Entry',         icon: <TrendingUp size={20} />,         path: '/dashboard/accounts/fuel-entry',                    allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.fuel.create', 'accounts.fuel.manage'] },
  { text: 'Manage Fuel',        icon: <TrendingUp size={20} />,         path: '/dashboard/accounts/fuel-management/manage-fuel',   allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.fuel.manage'] },
  { text: 'Cheques',            icon: <Wallet size={20} />,             path: '/dashboard/accounts/cheques',                       allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.cheque.reconcile'] },
  { text: 'Reports',            icon: <FileSpreadsheet size={20} />,    path: '/dashboard/accounts/reports',                       allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.report.view', 'accounts.report.export'] },
  { text: 'Settings',           icon: <Settings size={20} />,           path: '/dashboard/accounts/settings',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.settings.manage', 'accounts.view'] },
  { text: 'Audit Trail',        icon: <ShieldCheck size={20} />,        path: '/dashboard/accounts/audit',                         allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.audit.view'] },

  // --- Faculty Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/faculty',                               allowedAxes: ['faculty'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/faculty/access',                        allowedAxes: ['faculty'] },
  { text: 'My Students',        icon: <Users size={20} />,              path: '/dashboard/faculty/students',                      allowedAxes: ['faculty'] },
  { text: 'Absentees',          icon: <UserX size={20} />,              path: '/dashboard/faculty/absentees',                     allowedAxes: ['faculty'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/faculty/timetable',                     allowedAxes: ['faculty'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/faculty/sessions',                      allowedAxes: ['faculty'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/attendance',                    allowedAxes: ['faculty'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/faculty/curriculum',                    allowedAxes: ['faculty'] },
  { text: 'My Resources',       icon: <FileUp size={20} />,             path: '/dashboard/faculty/resources',                     allowedAxes: ['faculty'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/reports',                       allowedAxes: ['faculty'] },
  { text: 'Apply Leave',        icon: <CalendarClock size={20} />,      path: '/dashboard/faculty/leave',                         allowedAxes: ['faculty'] },
  { text: 'Support',             icon: <HelpCircle size={20} />,          path: '/dashboard/faculty/support',                       allowedAxes: ['faculty'] },

  // --- Student Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/student',                               allowedAxes: ['student'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/student/access',                        allowedAxes: ['student'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/student/curriculum',                    allowedAxes: ['student'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/student/resources',                     allowedAxes: ['student'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/student/timetable',                     allowedAxes: ['student'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,           path: '/dashboard/student/attendance',                    allowedAxes: ['student'] },
  { text: 'Apply Leave',        icon: <CalendarClock size={20} />,      path: '/dashboard/student/leave',                         allowedAxes: ['student'] },
  { text: 'Notifications',      icon: <Bell size={20} />,               path: '/dashboard/student/notifications',                  allowedAxes: ['student'] },
  { text: 'Progress',           icon: <BarChart3 size={20} />,           path: '/dashboard/student/progress',                      allowedAxes: ['student'] },

  // --- HOD (Head of Department) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/hod',                                   allowedAxes: ['hod'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/hod/access',                            allowedAxes: ['hod'] },
  { text: 'Department Students',icon: <Users size={20} />,              path: '/dashboard/hod/students',                          allowedAxes: ['hod'], requiredPermissions: ['student:view'] },
  { text: 'Department Faculty', icon: <UserSquare2 size={20} />,        path: '/dashboard/hod/faculty',                           allowedAxes: ['hod'], requiredPermissions: ['faculty:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/hod/leave',                             allowedAxes: ['hod'], requiredPermissions: ['leave:approve'] },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,      path: '/dashboard/hod/allocation',                        allowedAxes: ['hod'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/hod/sessions',                          allowedAxes: ['hod'], requiredPermissions: ['session:view'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/hod/reports',                           allowedAxes: ['hod'], requiredPermissions: ['report:view'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/hod/curriculum',                        allowedAxes: ['hod'], requiredPermissions: ['curriculum:view'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/hod/timetable',                         allowedAxes: ['hod'] },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/hod/calendar',                          allowedAxes: ['hod'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/hod/notifications',                     allowedAxes: ['hod'], requiredPermissions: ['notification:send'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/hod/smartboards',                       allowedAxes: ['hod'], requiredPermissions: ['smartboard:view'] },

  // --- Principal / Oversight ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/oversight',                             allowedAxes: ['oversight'] },
  { text: 'Access & Modules',   icon: <KeyRound size={20} />,           path: '/dashboard/oversight/access',                      allowedAxes: ['oversight'] },
  { text: 'All Departments',    icon: <Building2 size={20} />,          path: '/dashboard/oversight/departments',                 allowedAxes: ['oversight'], requiredPermissions: ['department:view'] },
  { text: 'All Faculty',        icon: <UserSquare2 size={20} />,        path: '/dashboard/oversight/faculty',                     allowedAxes: ['oversight'], requiredPermissions: ['faculty:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/oversight/leave',                       allowedAxes: ['oversight'], requiredPermissions: ['leave:approve'] },
  { text: 'All Students',       icon: <Users size={20} />,              path: '/dashboard/oversight/students',                    allowedAxes: ['oversight'], requiredPermissions: ['student:view'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/oversight/sessions',                    allowedAxes: ['oversight'], requiredPermissions: ['session:view'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/oversight/reports',                     allowedAxes: ['oversight'], requiredPermissions: ['report:view'] },
  { text: 'Classes',            icon: <Layers size={20} />,            path: '/dashboard/oversight/classes',                     allowedAxes: ['oversight'] },
  { text: 'Calendar',           icon: <CalendarDays size={20} />,       path: '/dashboard/oversight/calendar',                    allowedAxes: ['oversight'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,          path: '/dashboard/oversight/curriculum',                  allowedAxes: ['oversight'], requiredPermissions: ['curriculum:view'] },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,     path: '/dashboard/oversight/allocation',                  allowedAxes: ['oversight'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/oversight/smartboards',                 allowedAxes: ['oversight'], requiredPermissions: ['smartboard:view'] },
  { text: 'Security Events',    icon: <Fingerprint size={20} />,        path: '/dashboard/oversight/security',                    allowedAxes: ['oversight'], requiredPermissions: ['audit:view'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/oversight/notifications',               allowedAxes: ['oversight'], requiredPermissions: ['notification:send'] },
]

interface LayoutProps {
  children?: React.ReactNode
}


/** Small in-content spinner — sidebar and appbar are completely unaffected */
const ContentLoader = () => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '60vh',
      width: '100%',
    }}
  >
    <CircularProgress color="primary" size={36} thickness={4} />
  </Box>
)

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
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

  const currentAxis = useEffectiveAxis()
  const permissions = useAuthStore((s) => s.permissions)
  const capabilities = useAuthStore((s) => s.capabilities)
  // Faculty and Admin (academic) keep their sidebars persistently expanded
  // (15rem, the SessionNavBar open width) — other axes keep the collapsible
  // icon rail (3.05rem).
  const isFacultyAxis = currentAxis === 'faculty'
  const isPersistentAxis = isFacultyAxis || currentAxis === 'academic'
  const baseSidebarWidth = isPersistentAxis ? '15rem' : '3.05rem'
  const sidebarWidth = sidebarCollapsed ? '0px' : baseSidebarWidth
  // If the server doesn't have a /permissions endpoint, admins see everything
  const isAdminRole = role === 'admin' || role === 'super_admin'
  const hasPermissions = permissions.length > 0
  const { data: meContext } = useMeContext()
  const orgUnits = useMyOrgUnits()
  const supportSessions = useActiveSupportSessions(role === 'super_admin')
  const [activeScope, setActiveScopeState] = useState<string>(getActiveScope() ?? '')
  useEffect(() => {
    const sync = () => setActiveScopeState(getActiveScope() ?? '')
    window.addEventListener('ia_scope_changed', sync)
    return () => window.removeEventListener('ia_scope_changed', sync)
  }, [])
  const activeModules = new Set(meContext?.modules ?? [])
  const accessibleRoutes = masterSidebarConfig.filter((r) => {
    if (!r.allowedAxes.includes(currentAxis)) return false
    if (r.requiredCapabilities && r.requiredCapabilities.length > 0) {
      if (!r.requiredCapabilities.every((capability) => capabilities.includes(capability))) return false
    }
    if (r.requiredCapabilitiesAny && r.requiredCapabilitiesAny.length > 0) {
      if (!r.requiredCapabilitiesAny.some((capability) => capabilities.includes(capability))) return false
    }
    // Module projection (platform toggles): a bought-off module hides its page.
    if (r.module && myCaps) {
      if (!(myCaps.modules ?? []).includes(r.module)) return false
    }
    // Capability projection (platform toggles): hide items whose mapped
    // capability was switched off for this persona. Unmapped items stay.
    if (r.requiredPermissions && myCaps) {
      const caps = new Set(myCaps.capabilities ?? [])
      if (!r.requiredPermissions.every((p) => capabilityAllowed(p, caps))) return false
    }
    // A module the tenant did not buy must not appear in the navigation.
    // When the context endpoint is unavailable, keep the previous behaviour
    // rather than hiding the whole product.
    const requiredModule = moduleForPath(r.path)
    if (requiredModule && activeModules.size > 0 && !activeModules.has(requiredModule)) return false
    if (!pathFeatureAllowed(r.path, meContext?.surfaces)) return false
    if (!pathFeatureFlagAllowed(r.path, meContext?.feature_flags)) return false
    if (!pathCapabilityAllowed(r.path, meContext?.capability_denied)) return false
    if (r.requiredPermissions && r.requiredPermissions.length > 0) {
      if (hasPermissions) return r.requiredPermissions.every((p) => permissions.includes(p))
      if (isAdminRole) return true
      return false
    }
    return true
  })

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
    (hasPermissions
      ? routePermissions.every((p) => permissions.includes(p))
      : isAdminRole)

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
              transition: 'background-color 0.2s',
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
            {currentAxis !== 'faculty' && (
              <MenuItem
                component={Link}
                to={currentAxis === 'infra' ? '/dashboard/infrastructure/profile' : currentAxis === 'academic' ? '/dashboard/academic/profile' : `/dashboard/${currentAxis}/profile`}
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
        {accessibleRoutes.map((item, index) => {
          const isRootDashboard = [
            '/dashboard/academic',
            '/dashboard/infrastructure',
            '/dashboard/faculty',
            '/dashboard/student',
            '/dashboard/hod',
            '/dashboard/oversight'
          ].includes(item.path)

          const isActive = isRootDashboard
            ? location.pathname === item.path || location.pathname === `${item.path}/`
            : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)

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

          return (
            <Reveal key={`${item.text}-${item.path}`} as="div" delay={0.05 + index * 0.09} y={9}>
              <ListItem disablePadding sx={{ mb: 0.4 }}>
              <ListItemButton
                component={Link}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                sx={{
                  borderRadius: 2,
                  justifyContent: 'flex-start',
                  px: 1.8,
                  py: 0.9,
                  transition: 'all 0.18s ease',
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
            </Reveal>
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
          transition: 'width 0.3s ease, margin-left 0.3s ease',
        }}
      >
        <Reveal as="div" delay={0.05} duration={0.45} y={-8} blur={2}>
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon size={22} />
          </IconButton>
          <IconButton
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            color="inherit"
            edge="start"
            onClick={() => setSidebarCollapsed((v) => !v)}
            sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' }, color: 'text.primary' }}
          >
            <MenuIcon size={22} />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, maxW: { xs: 160, sm: 'none' } }}>
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text || 'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, mr: 0.5 }}>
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
                  transition: 'all 0.3s ease',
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
        </Reveal>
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
      <Box component="nav" sx={{ width: { sm: sidebarWidth }, flexShrink: { sm: 0 }, transition: 'width 0.3s ease', overflow: 'hidden' }}>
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
            profilePath={currentAxis === 'infra' ? '/dashboard/infrastructure/profile' : currentAxis === 'academic' ? '/dashboard/academic/profile' : `/dashboard/${currentAxis}/profile`}
            avatarUrl={avatarUrl}
            persistent={isPersistentAxis}
            hidden={sidebarCollapsed}
          />
        </Box>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 1.5, sm: 2.5, md: 3 },
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          position: 'relative',
          height: '100vh',
          overflowY: 'auto',
          overflowX: 'hidden',
          transition: 'width 0.3s ease',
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
                {children ?? (pathModuleAllowed(location.pathname, meContext?.modules) && pathFeatureAllowed(location.pathname, meContext?.surfaces) && pathFeatureFlagAllowed(location.pathname, meContext?.feature_flags) && pathCapabilityAllowed(location.pathname, meContext?.capability_denied) && permissionsAllowed ? <Outlet /> : (
                  <Box p={4}>
                    <Typography variant="h6" gutterBottom>Feature switched off</Typography>
                    <Typography variant="body2" color="text.secondary">
                      This page is disabled for your institution by the platform operator.
                    </Typography>
                  </Box>
                ))}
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
                  transition: 'background-color 0.15s ease',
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
