import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Reveal } from '@shared/components/Reveal'
import logoSquare from '@assets/logo_square.png'
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Link, useLocation } from "react-router-dom";
import { useState } from "react";
import { useThemeMode } from '@shared/theme/ThemeContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";




export interface SidebarRoute {
  text: string;
  icon: React.ReactNode;
  path: string;
  /** Collapsible submenu rendered under the parent entry. */
  children?: SidebarRoute[];
}

export interface SessionNavBarProps {
  routes: SidebarRoute[];
  userEmail?: string;
  userName?: string;
  onLogout?: () => void;
  avatarUrl?: string | null;
  /** @deprecated Sidebar is always static/expanded; prop kept for call-site compatibility. */
  persistent?: boolean;
  /** Hide the sidebar completely */
  hidden?: boolean;
}

export function SessionNavBar({ routes, userEmail, userName, onLogout, avatarUrl, hidden = false }: SessionNavBarProps) {
  // Static sidebar: always expanded (15rem) — never collapses or animates.
  const isCollapsed = false;
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const location = useLocation();
  const pathname = location.pathname;
  const isPathActive = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const { mode } = useThemeMode();
  const isDark = mode === 'dark';

  if (hidden) {
    return null;
  }
  
  return (
    <div
      className={cn(
        // Static sidebar: fixed width, never animates or collapses.
        "sidebar relative z-[1300] h-screen shrink-0 overflow-hidden border-r",
        isDark ? "border-[#1E1E1E]" : "border-[#E2E8F0]"
      )}
      style={{ width: "15rem" }}
    >
      <div
        className={cn(
          "relative z-40 flex h-full shrink-0 flex-col",
          isDark ? "bg-[#121212] text-gray-300" : "bg-white text-gray-700"
        )}
      >
        {/* QE-013: this container is navigation chrome, not a list — the
            actual route list is the <ul> below. (Was <ul> with <div> children
            and stray <li>s inside buttons, failing axe list/listitem.) */}
        <nav aria-label="Primary" className="flex h-full flex-col">
          <div className="flex grow flex-col items-center">
            <div className={cn(
              "flex h-[64px] w-full shrink-0 items-center justify-center border-b p-2",
              isDark ? "border-[#1E1E1E]" : "border-[#E2E8F0]"
            )}>
              <div className="flex w-full items-center justify-center gap-3 overflow-hidden px-2">
                <img src={logoSquare} alt="Logo" className="h-9 w-9 shrink-0 object-contain" />
                <span
                  className="flex w-fit items-center"
                >
                  {!isCollapsed && (
                    <span className="whitespace-nowrap text-[1.25rem] font-[900] tracking-[-0.04em] text-[#0F766E]">
                      IntelliAttend
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className=" flex h-full w-full flex-col">
              <div className="flex grow flex-col gap-4">
                <ScrollArea className="h-16 grow p-2">
                  <ul className={cn("flex w-full flex-col gap-1 list-none m-0 p-0")}>
                    {routes.map((route, index) => {
                      const children = route.children ?? [];
                      const childActive = children.some((child) => isPathActive(child.path));
                      const isActive = isPathActive(route.path) || childActive;
                      const hasChildren = children.length > 0;
                      const expanded = hasChildren && (expandedMenus[route.text] ?? childActive);
                      const rowClass = cn(
                        "flex h-10 w-full flex-row items-center rounded-lg px-2 py-2 transition",
                        isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                        isActive
                          ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-[#0F766E]")
                          : (isDark ? "text-gray-400" : "text-gray-700")
                      );
                      return (
                        <Reveal key={index} as="li" delay={0.08 + index * 0.09} y={8}>
                          {hasChildren ? (
                            <button
                              type="button"
                              aria-expanded={expanded}
                              title={route.text}
                              onClick={() =>
                                setExpandedMenus((current) => ({ ...current, [route.text]: !expanded }))
                              }
                              className={rowClass}
                            >
                              <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                                {route.icon}
                              </div>
                              <span className="flex w-full items-center">
                                {!isCollapsed && (
                                  <>
                                    <p className="ml-3 text-sm font-medium">{route.text}</p>
                                    <span className="ml-auto">
                                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                    </span>
                                  </>
                                )}
                              </span>
                            </button>
                          ) : (
                            <Link to={route.path} title={route.text} className={rowClass}>
                              <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                                {route.icon}
                              </div>
                              <span>
                                {!isCollapsed && (
                                  <p className="ml-3 text-sm font-medium">{route.text}</p>
                                )}
                              </span>
                            </Link>
                          )}
                          {hasChildren && expanded && !isCollapsed && (
                            <ul className="mt-0.5 flex flex-col gap-0.5 list-none m-0 p-0">
                              {children.map((child) => {
                                const childIsActive = isPathActive(child.path);
                                return (
                                  <li key={child.path}>
                                  <Link
                                    to={child.path}
                                    title={child.text}
                                    className={cn(
                                      "flex h-9 w-full flex-row items-center rounded-lg py-1.5 pl-8 pr-2 transition",
                                      isDark ? "hover:bg-white/5" : "hover:bg-gray-100",
                                      childIsActive
                                        ? (isDark ? "bg-[#132F2C] text-[#5EEAD4]" : "bg-teal-50 text-[#0F766E]")
                                        : (isDark ? "text-gray-400" : "text-gray-600")
                                    )}
                                  >
                                    <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                                      {child.icon}
                                    </div>
                                    <p className="ml-2.5 text-[13px] font-medium">{child.text}</p>
                                  </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </Reveal>
                      );
                    })}
                  </ul>
                </ScrollArea>
              </div>
              <div className="flex flex-col p-2">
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
                        <span
                          className="flex w-full items-center gap-2 overflow-hidden"
                        >
                          {!isCollapsed && (
                            <>
                              <div className="flex flex-col text-left overflow-hidden">
                                <span className={cn("text-sm font-semibold truncate", isDark ? "text-gray-100" : "text-gray-900")}>{userName || "Unknown User"}</span>
                                <span className={cn("text-[10px] truncate", isDark ? "text-gray-400" : "text-gray-500")}>{userEmail || ""}</span>
                              </div>
                              <ChevronsUpDown className="ml-auto h-4 w-4 text-gray-400" />
                            </>
                          )}
                        </span>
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
        </nav>
      </div>
    </div>
  );
}
