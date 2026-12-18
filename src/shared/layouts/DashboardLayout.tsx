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
  Fuel,
  ChevronRight,
  Store,
  ArrowLeftRight,
  ScanLine,
  IndianRupee,
  UtensilsCrossed,
} from 'lucide-react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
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
  /** Collapsible submenu. Each child is gated on its own; the parent shows
   *  only when at least one child is accessible. */
  children?: SidebarRoute[]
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
  {
    text: 'Stores', icon: <Store size={20} />, path: '/dashboard/stores',
    allowedAxes: ['accounts', 'academic'],
    requiredCapabilitiesAny: ['stores.view', 'stores.item.manage', 'stores.purchase.manage', 'stores.sale.manage', 'stores.stock.manage', 'stores.report.view'],
    children: [
      { text: 'Stores Dashboard',   icon: <LayoutDashboard size={18} />, path: '/dashboard/stores',                            allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Purchase Entry',     icon: <ShoppingCart size={18} />,    path: '/dashboard/stores/purchases/entry',            allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.purchase.manage'] },
      { text: 'Purchase View',      icon: <ClipboardList size={18} />,   path: '/dashboard/stores/purchases',                  allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Purchase Returns',   icon: <FileSpreadsheet size={18} />, path: '/dashboard/stores/purchases/returns',          allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.purchase.manage'] },
      { text: 'Sale Entry',         icon: <Wallet size={18} />,          path: '/dashboard/stores/sales/entry',                allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.sale.manage'] },
      { text: 'Sale View',          icon: <ClipboardList size={18} />,   path: '/dashboard/stores/sales',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Sale Returns',       icon: <FileSpreadsheet size={18} />, path: '/dashboard/stores/sales/returns',              allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.sale.manage'] },
      { text: 'Outward Entry',      icon: <Bus size={18} />,             path: '/dashboard/stores/outward/entry',              allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.outward.manage'] },
      { text: 'Outward View',       icon: <ClipboardList size={18} />,   path: '/dashboard/stores/outward',                    allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Manage Inwards',     icon: <Package size={18} />,         path: '/dashboard/stores/inwards',                    allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.inward.manage', 'stores.view'] },
      { text: 'Stock Overview',     icon: <Database size={18} />,        path: '/dashboard/stores/stock',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Adjustment Entry',   icon: <ClipboardCheck size={18} />,  path: '/dashboard/stores/adjustments/entry',          allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.stock.manage'] },
      { text: 'Adjustment View',    icon: <ClipboardList size={18} />,   path: '/dashboard/stores/adjustments',                allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Item Categories',    icon: <Layers size={18} />,          path: '/dashboard/stores/categories',                 allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.item.manage'] },
      { text: 'Item Management',    icon: <Package size={18} />,         path: '/dashboard/stores/items',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.item.manage'] },
      { text: 'Stock Transfers',    icon: <ArrowLeftRight size={18} />,  path: '/dashboard/stores/transfers',                  allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Low Stock',          icon: <TrendingUp size={18} />,      path: '/dashboard/stores/low-stock',                  allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.view'] },
      { text: 'Stores Reports',     icon: <FileSpreadsheet size={18} />, path: '/dashboard/stores/reports',                    allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.report.view'] },
      { text: 'Management Reports', icon: <BarChart3 size={18} />,       path: '/dashboard/stores/management-reports',         allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['stores.report.view'] },
    ],
  },
  {
    text: 'Student Expenses', icon: <Wallet size={20} />, path: '/dashboard/student-expenses',
    allowedAxes: ['accounts', 'academic'],
    requiredCapabilitiesAny: ['student-expenses.view', 'student-expenses.manage', 'student-expenses.deposit', 'student-expenses.payback.approve', 'student-expenses.attendance', 'student-expenses.report.view'],
    children: [
      { text: 'Student Expenses Dashboard', icon: <LayoutDashboard size={18} />, path: '/dashboard/student-expenses',                 allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.view'] },
      { text: 'Students View',              icon: <Users size={18} />,           path: '/dashboard/student-expenses/students',        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.view'] },
      { text: 'Deposit Entry',              icon: <FilePlus2 size={18} />,       path: '/dashboard/student-expenses/deposits',        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.deposit', 'student-expenses.view'] },
      { text: 'Cafeteria Entry',            icon: <Coffee size={18} />,          path: '/dashboard/student-expenses/cafeteria/entry', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.manage'] },
      { text: 'Cafeteria View',             icon: <ClipboardList size={18} />,   path: '/dashboard/student-expenses/cafeteria',       allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.view'] },
      { text: 'Hostel Expense Entry',       icon: <BedDouble size={18} />,       path: '/dashboard/student-expenses/hostel-expenses/entry', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.manage'] },
      { text: 'Hostel Expense View',        icon: <ClipboardList size={18} />,   path: '/dashboard/student-expenses/hostel-expenses', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.view'] },
      { text: 'Mess Expense Entry',         icon: <UtensilsCrossed size={18} />, path: '/dashboard/student-expenses/mess-expenses/entry', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.manage'] },
      { text: 'Mess Expense View',          icon: <ClipboardList size={18} />,   path: '/dashboard/student-expenses/mess-expenses',   allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.view'] },
      { text: 'Payback Entry',              icon: <IndianRupee size={18} />,     path: '/dashboard/student-expenses/paybacks',        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.manage', 'student-expenses.view'] },
      { text: 'Mess Attendance',            icon: <ScanLine size={18} />,        path: '/dashboard/student-expenses/mess-attendance', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.attendance'] },
      { text: 'Expense Categories',         icon: <Layers size={18} />,          path: '/dashboard/student-expenses/categories',      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.manage'] },
      { text: 'Student Expenses Reports',   icon: <BarChart3 size={18} />,       path: '/dashboard/student-expenses/reports',         allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['student-expenses.report.view'] },
    ],
  },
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
  {
    text: 'Vouchers', icon: <FileUp size={20} />, path: '/dashboard/accounts/vouchers',
    allowedAxes: ['accounts', 'academic'],
    requiredCapabilitiesAny: ['accounts.view', 'accounts.voucher.create', 'accounts.voucher.approve'],
    children: [
      { text: 'Manage Vouchers', icon: <FileSpreadsheet size={18} />, path: '/dashboard/accounts/vouchers',        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.view'] },
      { text: 'Voucher Entry',   icon: <FilePlus2 size={18} />,       path: '/dashboard/accounts/vouchers/entry',  allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.voucher.create'] },
    ],
  },
  { text: 'Ledger Report',      icon: <Database size={20} />,           path: '/dashboard/accounts/ledger',                        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.view', 'accounts.ledger.manage', 'accounts.report.view'] },
  { text: 'Vehicles & Expenses', icon: <Bus size={20} />,               path: '/dashboard/accounts/vehicles',                      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.vehicle-expense.manage', 'accounts.vehicle-expense.approve'] },
  { text: 'Vehicle Expense Entry', icon: <Bus size={20} />,             path: '/dashboard/accounts/vehicle-expenses',             allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.vehicle-expense.view', 'accounts.vehicle-expense.create', 'accounts.vehicle-expense.manage'] },
  {
    text: 'Fuel', icon: <Fuel size={20} />, path: '/dashboard/accounts/fuel-management',
    allowedAxes: ['accounts', 'academic'],
    requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.fuel.manage', 'accounts.fuel.create', 'accounts.fuel.approve', 'accounts.fuel.print', 'accounts.fuel.export'],
    children: [
      { text: 'Fuel Register', icon: <Fuel size={18} />,               path: '/dashboard/accounts/fuel',                        allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.manage', 'accounts.fuel.approve', 'accounts.fuel.view'] },
      { text: 'Fuel Entry',    icon: <TrendingUp size={18} />,          path: '/dashboard/accounts/fuel-entry',                  allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.fuel.create', 'accounts.fuel.manage'] },
      { text: 'Manage Fuel',   icon: <Settings size={18} />,            path: '/dashboard/accounts/fuel-management/manage-fuel', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.fuel.manage'] },
      { text: 'Fuel Report',   icon: <FileSpreadsheet size={18} />,     path: '/dashboard/accounts/fuel-management/fuel-report', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.fuel.view', 'accounts.report.view'] },
    ],
  },
  {
    text: 'Cheques', icon: <Wallet size={20} />, path: '/dashboard/accounts/cheques',
    allowedAxes: ['accounts', 'academic'],
    requiredCapabilitiesAny: ['accounts.cheque.view', 'accounts.cheque.reconcile', 'accounts.cheque.submit', 'accounts.cheque.clear'],
    children: [
      { text: 'Cheques',              icon: <Wallet size={18} />, path: '/dashboard/accounts/cheques',                              allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.cheque.reconcile'] },
      { text: 'To Be Cleared Cheques', icon: <Wallet size={18} />, path: '/dashboard/accounts/cheque-management/to-be-cleared',      allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.cheque.view', 'accounts.cheque.reconcile'] },
      { text: 'Sent for Clearance',    icon: <Wallet size={18} />, path: '/dashboard/accounts/cheque-management/sent-for-clearance', allowedAxes: ['accounts', 'academic'], requiredCapabilitiesAny: ['accounts.cheque.view', 'accounts.cheque.reconcile', 'accounts.cheque.submit', 'accounts.cheque.clear'] },
    ],
  },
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



export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  // Explicit expand/collapse state per submenu; unset means "open when active".
  const [menuState, setMenuState] = useState<Record<string, boolean>>({})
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
  const isRouteAccessible = (r: SidebarRoute): boolean => {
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
  }
  const accessibleRoutes = masterSidebarConfig.filter((r) =>
    r.children && r.children.length > 0 ? r.children.some(isRouteAccessible) : isRouteAccessible(r),
  )
  const flatRoutes = useMemo(
    () => masterSidebarConfig.flatMap((r) => [r, ...(r.children ?? [])]),
    [],
  )
  const isPathActive = (path: string) => {
    const isRootDashboard = [
      '/dashboard/academic',
      '/dashboard/infrastructure',
      '/dashboard/faculty',
      '/dashboard/student',
      '/dashboard/hod',
      '/dashboard/oversight',
    ].includes(path)
    return isRootDashboard
      ? location.pathname === path || location.pathname === `${path}/`
      : location.pathname === path || location.pathname.startsWith(`${path}/`)
  }
  const activeRouteTitle = (() => {
    const matches = flatRoutes.filter((r) => isPathActive(r.path))
    matches.sort((a, b) => b.path.length - a.path.length)
    return matches[0]?.text
  })()

  // The sidebar hides a link without permissions; the outlet must refuse the
  // same page when someone navigates by URL.
  const routePermissions = useMemo(() => {
    const matches = flatRoutes.filter(
      (r) => location.pathname === r.path || location.pathname.startsWith(`${r.path}/`),
    )
    matches.sort((a, b) => b.path.length - a.path.length)
    return matches[0]?.requiredPermissions ?? []
  }, [location.pathname, flatRoutes])
  const permissionsAllowed =
    routePermissions.length === 0 ||
    (hasPermissions
      ? routePermissions.every((p) => permissions.includes(p))
      : isAdminRole)

  type DrawerNotification = { id?: string; title?: string; message?: string; body?: string; time?: string; priority?: string }
  const [drawerNotifications, setDrawerNotifications] = useState<DrawerNotification[]>([])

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
            role="button"
            tabIndex={0}
            aria-label={`Open profile settings for ${user.displayName || user.email || 'your account'}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setAnchorEl(e.currentTarget)
              }
            }}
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
            <Avatar src={avatarUrl || undefined} sx={{ bgcolor: '#0F766E', color: '#fff', width: 38, height: 38, fontWeight: 700, flexShrink: 0 }}>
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
        {accessibleRoutes.map((item) => {
          const visibleChildren = (item.children ?? []).filter(isRouteAccessible)
          const childActive = visibleChildren.some((child) => isPathActive(child.path))
          const isActive = isPathActive(item.path) || childActive
          const hasChildren = visibleChildren.length > 0
          const expanded = hasChildren && (menuState[item.text] ?? childActive)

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
          const itemSx = {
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
          } as const
          const iconSx = {
            color: isActive ? activeColor : (theme.palette.mode === 'dark' ? '#94a3b8' : '#64748b'),
            minWidth: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            '& svg': { width: 18, height: 18, strokeWidth: isActive ? 2.2 : 1.8 },
          } as const

          return (

              <ListItem component="div" key={item.path || item.text} disablePadding sx={{ mb: 0.4, flexDirection: 'column', alignItems: 'stretch' }}>
                <ListItemButton
                  {...(hasChildren
                    ? { onClick: () => setMenuState((current) => ({ ...current, [item.text]: !expanded })) }
                    : { component: Link, to: item.path, onClick: () => setMobileOpen(false) })}
                  sx={itemSx}
                >
                  <ListItemIcon sx={iconSx}>{item.icon}</ListItemIcon>
                  <ListItemText
                    primary={item.text}
                    primaryTypographyProps={{
                      fontWeight: isActive ? 600 : 500,
                      variant: 'body2',
                      fontSize: '0.86rem',
                      letterSpacing: '-0.01em',
                    }}
                  />
                  {hasChildren && (
                    <Box sx={{ display: 'flex', ml: 'auto', color: 'inherit' }}>
                      {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </Box>
                  )}
                </ListItemButton>
                {expanded && (
                  <List component="div" disablePadding sx={{ mt: 0.25 }}>
                    {visibleChildren.map((child) => {
                      const childIsActive = isPathActive(child.path)
                      return (
                        <ListItem key={child.path} disablePadding sx={{ mb: 0.2 }}>
                          <ListItemButton
                            component={Link}
                            to={child.path}
                            onClick={() => setMobileOpen(false)}
                            sx={{
                              borderRadius: 2,
                              pl: 4.2,
                              py: 0.65,
                              bgcolor: childIsActive ? activeBg : 'transparent',
                              color: childIsActive ? activeColor : defaultColor,
                              '&:hover': { bgcolor: hoverBg },
                            }}
                          >
                            <ListItemIcon sx={{ ...iconSx, minWidth: 28, '& svg': { width: 16, height: 16 } }}>
                              {child.icon}
                            </ListItemIcon>
                            <ListItemText
                              primary={child.text}
                              primaryTypographyProps={{
                                fontWeight: childIsActive ? 600 : 500,
                                variant: 'body2',
                                fontSize: '0.82rem',
                              }}
                            />
                          </ListItemButton>
                        </ListItem>
                      )
                    })}
                  </List>
                )}
              </ListItem>
          )
        })}
      </List>

      <Box sx={{ p: 1.5 }}>
        <Divider sx={{ mb: 1, borderColor: border }} />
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
    <Box sx={{ display: 'flex', flexWrap: 'wrap', bgcolor: theme.palette.background.default, minHeight: '100vh', overflowX: 'hidden' }}>

      {/* ── Top AppBar — NEVER re-renders on route change ── */}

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
      <Box component="nav" sx={{ flexShrink: 0 }}>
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
            avatarUrl={avatarUrl}
            persistent
          />
        </Box>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        sx={{
          // Fills the space left by the sidebar; the sidebar is in flow so
          // there is no width arithmetic and nothing can be overlapped.
          // Basis 0 (not auto) so the shell's flex-wrap can never push the
          // whole column onto a second line when content is wide.
          flex: '1 1 0%',
          minWidth: 0,
          p: 0,
          position: 'relative',
          height: '100vh',
          maxHeight: '100dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          top: 0,
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
          zIndex: (t) => t.zIndex.drawer + 1,
          transition: 'width 0.3s ease, margin-left 0.3s ease',
        }}
      >

        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon size={22} />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {activeRouteTitle || 'Institutional Portal'}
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
                  {(orgUnits.data?.units ?? []).map((u) => (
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
            {/* QE-016: status is never colour-only — text label is present at
                every viewport (short form on xs) and announced via role=status. */}
            <Box role="status" aria-live="polite" aria-label={isConnected ? 'All systems live' : 'Systems offline'}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: { xs: 0.5, sm: 1 } }}>
              <Box aria-hidden="true"
                sx={{
                  width: 8, height: 8, borderRadius: '50%',
                  bgcolor: isConnected ? '#00A36C' : '#EA5455',
                  boxShadow: isConnected ? '0 0 8px #00A36C' : 'none',
                  transition: 'all 0.3s ease',
                  flexShrink: 0
                }}
              />
              <Typography aria-hidden="true" variant="caption" color={isConnected ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600, userSelect: 'none', display: { xs: 'none', sm: 'inline' } }}>
                {isConnected ? 'LIVE SYSTEMS' : 'OFFLINE'}
              </Typography>
              <Typography aria-hidden="true" variant="caption" color={isConnected ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600, userSelect: 'none', display: { xs: 'inline', sm: 'none' } }}>
                {isConnected ? 'LIVE' : 'OFFLINE'}
              </Typography>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>
        <Suspense fallback={null}>
          <Box sx={{ maxWidth: { xs: '100%', xl: 1800 }, mx: 'auto', width: '100%', position: 'relative', zIndex: 1, p: { xs: 1.5, sm: 2.5, md: 3 }, pb: 4 }}>
            {children ?? (pathModuleAllowed(location.pathname, meContext?.modules) && pathFeatureAllowed(location.pathname, meContext?.surfaces) && pathFeatureFlagAllowed(location.pathname, meContext?.feature_flags) && pathCapabilityAllowed(location.pathname, meContext?.capability_denied) && permissionsAllowed ? <Outlet /> : (
              <Box p={4}>
                <Typography variant="h6" gutterBottom>Feature switched off</Typography>
                <Typography variant="body2" color="text.secondary">
                  This page is disabled for your institution by the platform operator.
                </Typography>
              </Box>
            ))}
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
              <IconButton aria-label={isNotificationFullScreen ? 'Exit full screen' : 'Full screen'} onClick={() => setIsNotificationFullScreen(!isNotificationFullScreen)} size="small" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                {isNotificationFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Close">
              <IconButton aria-label="Close notifications" onClick={() => setNotificationDrawerOpen(false)} size="small">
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
