import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion } from "framer-motion";
import logoSquare from '@assets/logo_square.png'
import {
  ChevronsUpDown,
  ChevronDown,
  ChevronRight,
  Clock,
  LogOut,
  Settings,
  Trash2,
  UserCircle,
} from "lucide-react";
import {
  readOpenSections, persistOpenSections,
  type RecentEntry,
} from '@shared/lib/navRecents';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Link, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { useThemeMode } from '@shared/theme/ThemeContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const sidebarVariants = {
  open: {
    width: "15rem",
  },
  closed: {
    width: "3.05rem",
  },
};

const contentVariants = {
  open: { display: "block", opacity: 1 },
  closed: { display: "block", opacity: 1 },
};

const transitionProps = {
  type: "tween",
  ease: "easeOut",
  duration: 0.2,
  staggerChildren: 0.1,
};

const staggerVariants = {
  open: {
    transition: { staggerChildren: 0.03, delayChildren: 0.02 },
  },
};

export interface SidebarRoute {
  text: string;
  icon: React.ReactNode;
  path: string;
  /** Category batch: consecutive routes sharing a group render together
   *  under one label with a left edge line. */
  group?: string;
}

export interface SessionNavBarProps {
  routes: SidebarRoute[];
  userEmail?: string;
  userName?: string;
  onLogout?: () => void;
  settingsPath?: string;
  profilePath?: string;
  avatarUrl?: string | null;
  /** Keep the sidebar expanded at all times instead of collapsing to an icon rail */
  persistent?: boolean;
  /** Hide the sidebar completely */
  hidden?: boolean;
  /** Hide the Profile/Settings bottom shortcut (e.g. Super Admin has no tenant profile route) */
  hideBottomNav?: boolean;
  /** Recently viewed entries computed by the layout (single source of truth) */
  recents?: RecentEntry[];
  onClearRecents?: () => void;
  /** Same uid/email key DashboardLayout uses for localStorage-backed nav state */
  navUserId?: string;
}

export function SessionNavBar({ routes, userEmail, userName, onLogout, settingsPath = "/settings", profilePath = "/profile", avatarUrl, persistent = false, hidden = false, hideBottomNav = false, recents = [], onClearRecents, navUserId = 'anonymous' }: SessionNavBarProps) {
  // `persistent` axes always render expanded; other axes use a hover-driven
  // icon rail. Deriving the collapsed state keeps both modes correct even if
  // the effective axis changes while the layout stays mounted.
  const [railCollapsed, setRailCollapsed] = useState(true);
  const isCollapsed = persistent ? false : railCollapsed;
  const location = useLocation();
  const pathname = location.pathname;
  const { mode } = useThemeMode();
  const isDark = mode === 'dark';

  // Group by nav `group` regardless of route order (metadata-driven sections).
  const groups = useMemo(() => {
    const map = new Map<string, SidebarRoute[]>();
    for (const route of routes) {
      // "Overview" holds the landing Dashboard; show it directly, never nested.
      if (route.group === "Overview") continue;
      const label = route.group || "General";
      const list = map.get(label) || [];
      list.push(route);
      map.set(label, list);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [routes]);

  // Intelligent disclosure: when the permitted menu is small enough to fit
  // comfortably, show every link directly (no dropdowns). Collapse into
  // sections only when there would be too many items to scan at a glance.
  const directItems = routes.filter((r) => r.group === "Overview");
  const flatMode = routes.length <= 12;

  const recentsKey = navUserId || 'anonymous';
  const [openSections, setOpenSections] = useState(() => readOpenSections(recentsKey));

  const activeRoute = useMemo(
    () => routes.find((r) => pathname === r.path || (r.path !== '/' && pathname.startsWith(r.path + '/'))),
    [routes, pathname],
  );

  // Sync localStorage-backed section open state on user/route change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenSections(readOpenSections(recentsKey));
  }, [recentsKey]);

  useEffect(() => {
    if (!activeRoute?.group) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenSections((prev) => {
      if (prev[activeRoute.group!] === true) return prev;
      const next = { ...prev, [activeRoute.group!]: true };
      persistOpenSections(recentsKey, next);
      return next;
    });
  }, [recentsKey, activeRoute?.group]); // eslint-disable-line react-hooks/exhaustive-deps

  const isSectionOpen = (label: string) =>
    openSections[label] !== undefined ? openSections[label] : activeRoute?.group === label;

  const toggleSection = (label: string) => {
    setOpenSections((prev) => {
      const next = { ...prev, [label]: !isSectionOpen(label) };
      persistOpenSections(recentsKey, next);
      return next;
    });
  };

  if (hidden) {
    return null;
  }
  
  return (
    <motion.div
      className={cn(
        "sidebar fixed left-0 z-[1300] h-full shrink-0 border-r",
        isDark ? "border-[#1E1E1E]" : "border-[#E2E8F0]"
      )}
      initial={isCollapsed ? "closed" : "open"}
      animate={isCollapsed ? "closed" : "open"}
      variants={sidebarVariants}
      transition={transitionProps as any}
      onMouseEnter={persistent ? undefined : () => setRailCollapsed(false)}
      onMouseLeave={persistent ? undefined : () => setRailCollapsed(true)}
    >
      <motion.div
        className={cn(
          "relative z-40 flex h-full shrink-0 flex-col transition-all",
          isDark ? "bg-[#121212] text-gray-300" : "bg-white text-gray-700"
        )}
        variants={contentVariants}
      >
        <motion.ul variants={staggerVariants} className="flex h-full flex-col">
          <div className="flex grow flex-col items-center">
            <div className={cn(
              "flex h-[64px] w-full shrink-0 items-center justify-center border-b p-2",
              isDark ? "border-[#1E1E1E]" : "border-[#E2E8F0]"
            )}>
              <div className="flex w-full items-center justify-center gap-3 overflow-hidden px-2">
                <img src={logoSquare} alt="Logo" className="h-9 w-9 shrink-0 object-contain" />
                <li className="flex w-fit items-center">
                  {!isCollapsed && (
                    <span className="whitespace-nowrap text-[1.25rem] font-[900] tracking-[-0.04em] text-[#14B8A6]">
                      IntelliAttend
                    </span>
                  )}
                </li>
              </div>
            </div>

            <div className=" flex h-full w-full flex-col">
              <div className="flex grow flex-col gap-4">
                <ScrollArea className="h-16 grow p-2">
                  <div className={cn("flex w-full flex-col gap-1")}>
                    {recents.length > 0 && (
                      <div className={cn("mb-1 pb-1 border-b", isDark ? "border-[#1E1E1E]" : "border-[#E2E8F0]")}>
                        <div className="flex items-center justify-between px-2 pb-1">
                          {isCollapsed ? (
                            <Clock className={cn("h-4 w-4", isDark ? "text-gray-300" : "text-gray-700")} />
                          ) : (
                            <>
                              <span className={cn("flex items-center gap-1.5 text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                                <Clock className="h-4 w-4" /> RECENTS
                              </span>
                              <button
                                type="button"
                                aria-label="Clear recents"
                                title="Clear recents"
                                onClick={onClearRecents}
                                className={cn("rounded p-0.5", isDark ? "hover:bg-white/5" : "hover:bg-gray-100")}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                        {recents.map((entry) => {
                          const icon = routes.find((r) => r.path === entry.path)?.icon;
                          const isActive = pathname === entry.path;
                          return (
                            <Link
                              key={entry.path}
                              to={entry.path}
                              aria-label={`Recent: ${entry.label}`}
                              title={entry.label}
                              className={cn(
                                "flex h-10 w-full flex-row items-center rounded-lg px-2 py-2",
                                isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                                isActive
                                  ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-teal-600")
                                  : (isDark ? "text-gray-400" : "text-gray-700")
                              )}
                            >
                              <div className="flex h-4 w-4 shrink-0 items-center justify-center">{icon}</div>
                              {!isCollapsed && <p className="ml-3 text-sm font-medium">{entry.label}</p>}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                    {directItems.map((route) => {
                      const isActive = pathname === route.path || (route.path !== '/' && pathname.startsWith(route.path));
                      return (
                        <Link
                          key={route.path}
                          to={route.path}
                          aria-label={route.text}
                          title={route.text}
                          className={cn(
                            "flex h-10 w-full flex-row items-center rounded-lg px-2 py-2",
                            isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                            isActive
                              ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-teal-600")
                              : (isDark ? "text-gray-400" : "text-gray-700")
                          )}
                        >
                          <div className="flex h-4 w-4 shrink-0 items-center justify-center">{route.icon}</div>
                          {!isCollapsed && <p className="ml-3 text-sm font-medium">{route.text}</p>}
                        </Link>
                      );
                    })}
                    {flatMode ? groups.flatMap((g) => g.items).map((route) => {
                      const isActive = pathname === route.path || (route.path !== '/' && pathname.startsWith(route.path));
                      return (
                        <Link
                          key={route.path}
                          to={route.path}
                          aria-label={route.text}
                          title={route.text}
                          className={cn(
                            "flex h-10 w-full flex-row items-center rounded-lg px-2 py-2",
                            isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                            isActive
                              ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-teal-600")
                              : (isDark ? "text-gray-400" : "text-gray-700")
                          )}
                        >
                          <div className="flex h-4 w-4 shrink-0 items-center justify-center">{route.icon}</div>
                          {!isCollapsed && <p className="ml-3 text-sm font-medium">{route.text}</p>}
                        </Link>
                      );
                    }) : groups.map((group) => {
                      const open = isSectionOpen(group.label);
                      const sectionActive = group.items.some((r) => pathname === r.path || (r.path !== '/' && pathname.startsWith(r.path + '/')));
                      return (
                        <div key={group.label} className="flex flex-col gap-1">
                          <button
                            type="button"
                            aria-label={`Toggle ${group.label} section`}
                            aria-expanded={open}
                            onClick={() => toggleSection(group.label)}
                            className={cn(
                              "flex h-10 w-full items-center justify-between rounded-lg px-2 py-2 text-left",
                              isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                              sectionActive
                                ? (isDark ? "text-[#5EEAD4]" : "text-teal-600")
                                : (isDark ? "text-teal-300/70" : "text-teal-700/70")
                            )}
                          >
                            <span className="flex items-center gap-3 overflow-hidden">
                              <span className="flex h-4 w-4 shrink-0 items-center justify-center">{group.items[0]?.icon}</span>
                              {!isCollapsed && <span className="truncate text-sm font-medium">{group.label}</span>}
                            </span>
                            {!isCollapsed && (
                              open
                                ? <ChevronDown className="h-4 w-4 shrink-0" />
                                : <ChevronRight className="h-4 w-4 shrink-0" />
                            )}
                          </button>
                          {(open || isCollapsed) && (
                            <div className="flex flex-col gap-1 ml-2 border-l-2 pl-1.5 border-[#0d9488]">
                              {group.items.map((route) => {
                                const isActive = pathname === route.path || (route.path !== '/' && pathname.startsWith(route.path));
                                return (
                                  <Link
                                    key={route.path}
                                    to={route.path}
                                    aria-label={route.text}
                                    title={route.text}
                                    className={cn(
                                      "flex h-10 w-full flex-row items-center rounded-lg px-2 py-2",
                                      isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                                      isActive
                                        ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-teal-600")
                                        : (isDark ? "text-gray-400" : "text-gray-700")
                                    )}
                                  >
                                    <div className="flex h-4 w-4 shrink-0 items-center justify-center">{route.icon}</div>
                                    {!isCollapsed && <p className="ml-3 text-sm font-medium">{route.text}</p>}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>
              <div className="flex flex-col p-2">
                {!hideBottomNav && (() => {
                  const isProfileAxis = settingsPath?.includes('/faculty') || settingsPath?.includes('/academic')
                    || profilePath?.includes('/faculty') || profilePath?.includes('/academic')
                    || pathname.startsWith('/dashboard/faculty') || pathname.startsWith('/dashboard/academic');
                  const bottomNavPath = isProfileAxis ? profilePath : settingsPath;
                  const isBottomNavActive = pathname === bottomNavPath || (bottomNavPath !== '/' && pathname.startsWith(bottomNavPath));
                  return (
                    <Link
                      to={bottomNavPath}
                      aria-label={isProfileAxis ? 'Profile' : 'Settings'}
                      title={isProfileAxis ? 'Profile' : 'Settings'}
                      className={cn(
                        "mt-auto flex h-10 w-full flex-row items-center rounded-lg px-2 py-2 transition",
                        isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                        isBottomNavActive
                          ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-teal-600")
                          : (isDark ? "text-gray-400" : "text-gray-700")
                      )}
                    >
                      {isProfileAxis ? (
                        <UserCircle className="h-4 w-4 shrink-0" />
                      ) : (
                        <Settings className="h-4 w-4 shrink-0" />
                      )}
                      <li>
                        {!isCollapsed && (
                          <p className="ml-3 text-sm font-medium">
                            {isProfileAxis ? "Profile" : "Settings"}
                          </p>
                        )}
                      </li>
                    </Link>
                  );
                })()}
                <div className="mt-2">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger className="w-full outline-none">
                      <div className={cn(
                        "flex h-12 w-full flex-row items-center gap-2 rounded-lg pl-0 pr-2 py-1.5 transition",
                        isDark ? "hover:bg-white/5" : "hover:bg-gray-100"
                      )}>
                        <Avatar className={cn(
                          "size-8 shrink-0 border",
                          isDark ? "border-gray-800" : "border-gray-200"
                        )}>
                          <AvatarImage src={avatarUrl || undefined} alt="User" />
                          <AvatarFallback className={isDark ? "bg-teal-900 text-teal-300" : "bg-teal-100 text-teal-700"}>
                            {userName ? userName.charAt(0).toUpperCase() : 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <li className="flex w-full items-center gap-2 overflow-hidden">
                          {!isCollapsed && (
                            <>
                              <div className="flex flex-col text-left overflow-hidden">
                                <span className={cn("text-sm font-semibold truncate", isDark ? "text-gray-100" : "text-gray-900")}>{userName || "Unknown User"}</span>
                                <span className={cn("text-[10px] truncate", isDark ? "text-gray-400" : "text-gray-500")}>{userEmail || ""}</span>
                              </div>
                              <ChevronsUpDown className="ml-auto h-4 w-4 text-gray-400" />
                            </>
                          )}
                        </li>
                      </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent 
                      side="right"
                      align="end"
                      sideOffset={12} 
                      className={cn(
                        "w-[15rem] border shadow-xl rounded-xl p-1",
                        isDark ? "bg-[#1A1A1A] border-gray-800" : "bg-white border-gray-200"
                      )}
                    >
                      <div className="flex flex-row items-center gap-3 p-3">
                        <Avatar className="size-10">
                          <AvatarImage src={avatarUrl || undefined} alt="User" />
                          <AvatarFallback className={isDark ? "bg-teal-900 text-teal-300" : "bg-teal-100 text-teal-700"}>
                            {userName ? userName.charAt(0).toUpperCase() : 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col text-left overflow-hidden">
                          <span className={cn("text-sm font-semibold truncate", isDark ? "text-gray-100" : "text-gray-900")}>
                            {userName || "Unknown User"}
                          </span>
                          <span className={cn("line-clamp-1 text-xs truncate", isDark ? "text-gray-400" : "text-gray-500")}>
                            {userEmail || "No email available"}
                          </span>
                        </div>
                      </div>
                      <DropdownMenuSeparator className={isDark ? "bg-gray-800" : "bg-gray-200"} />
                      <DropdownMenuItem
                        className={cn(
                          "flex items-center gap-2 cursor-pointer text-red-600",
                          isDark ? "focus:bg-red-900/20 text-red-400" : "focus:bg-red-50"
                        )}
                        onClick={onLogout}
                      >
                        <LogOut className="h-4 w-4" /> <span>Sign out</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          </div>
        </motion.ul>
      </motion.div>
    </motion.div>
  );
}
