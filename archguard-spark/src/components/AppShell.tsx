import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen,
  FileText,
  FolderKanban,
  History,
  LayoutDashboard,
  Home,
  LayoutTemplate,
  Moon,
  Settings,
  Sun,
  ShieldCheck,
  Users,
  Workflow,
  LogIn,
  UserPlus,
  CircleUserRound,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { DesignerNavigationContext } from "@/lib/designerNavigation";
import AuthDialog from "@/components/ui/auth-modal";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/designer", label: "Architecture Designer", icon: Workflow },
  { to: "/projects", label: "My Projects", icon: FolderKanban },
  { to: "/history", label: "Review History", icon: History },
  { to: "/knowledge", label: "Knowledge Hub", icon: BookOpen },
  { to: "/templates", label: "Templates", icon: LayoutTemplate },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/team", label: "Team Collaboration", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/profile", label: "Profile", icon: CircleUserRound },
] as const;

const CANVAS_THEME_STORAGE_KEY = "archguard-canvas-theme";
const CANVAS_THEME_EVENT = "archguard:canvas-theme-change";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isDesigner = pathname === "/designer";
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [designerSidebarOpen, setDesignerSidebarOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user, displayName: sidebarUserLabel } = useAuth();
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authOpen, setAuthOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarPreferenceLoaded, setSidebarPreferenceLoaded] = useState(false);
  const sidebarUserInitial = user?.initial ?? sidebarUserLabel[0]?.toUpperCase() ?? "?";

  useEffect(() => {
    const savedPreference = window.localStorage.getItem("sidebar.collapsed") === "1";
    setSidebarCollapsed(savedPreference);
    setSidebarPreferenceLoaded(true);
  }, []);

  useEffect(() => {
    if (!sidebarPreferenceLoaded) return;
    window.localStorage.setItem("sidebar.collapsed", sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed, sidebarPreferenceLoaded]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const syncDesignerSidebar = () => {
      setIsDesktopViewport(media.matches);
      setDesignerSidebarOpen(media.matches);
    };
    media.addEventListener("change", syncDesignerSidebar);
    syncDesignerSidebar();
    return () => media.removeEventListener("change", syncDesignerSidebar);
  }, []);

  const toggleAppTheme = () => {
    const nextCanvasTheme = theme === "dark" ? "light" : "dark";
    toggleTheme();
    try {
      window.localStorage.setItem(CANVAS_THEME_STORAGE_KEY, nextCanvasTheme);
    } catch {
      // Canvas theme still updates in memory if browser storage is unavailable.
    }
    window.dispatchEvent(
      new CustomEvent(CANVAS_THEME_EVENT, { detail: nextCanvasTheme }),
    );
  };

  const toggleDesignerSidebar = () => {
    if (isDesktopViewport) {
      setSidebarCollapsed((collapsed) => !collapsed);
      return;
    }
    setDesignerSidebarOpen((open) => !open);
  };

  const openAuth = (mode: "login" | "signup") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <aside
        id="archguard-sidebar"
        aria-hidden={isDesigner && !designerSidebarOpen}
        inert={isDesigner && !designerSidebarOpen}
        className={cn(
          "archguard-sidebar shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width,transform,opacity] duration-200 ease-in-out motion-reduce:transition-none",
          sidebarCollapsed ? "w-14" : "w-[var(--sidebar-width)]",
          isDesigner
            ? cn(
                "fixed bottom-0 left-0 top-16 z-50 flex shadow-xl",
                "md:relative md:bottom-auto md:top-0 md:z-10 md:shadow-none",
                designerSidebarOpen
                  ? "translate-x-0 opacity-100"
                  : "-translate-x-full pointer-events-none opacity-0",
                "md:translate-x-0 md:pointer-events-auto md:opacity-100",
              )
            : "hidden md:flex",
        )}
      >
        <Link
          to="/"
          aria-label="ArchGuard AI home"
          title="ArchGuard AI home"
          className={cn(
            "flex items-center gap-2.5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            sidebarCollapsed ? "justify-center px-2" : "px-4",
          )}
        >
          <div className="flex shrink-0 items-center justify-center">
            <img src="/ArchGuard_Logo.png" alt="ArchGuard Logo" className="sidebar-logo h-9 w-auto object-contain" />
          </div>
          <div className={cn("leading-tight", sidebarCollapsed && "hidden")}>
            <div className="sidebar-brand-title text-sm font-semibold tracking-tight">ArchGuard AI</div>
            <div className="sidebar-brand-subtitle text-[11px] text-muted-foreground">Architecture Review</div>
          </div>
        </Link>

        <nav className="sidebar-nav min-h-0 flex-1 space-y-0.5 overflow-hidden px-2 py-2">
          {NAV.filter((item) => item.to !== "/profile" || Boolean(user)).map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "archguard-sidebar-link flex min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                  sidebarCollapsed && "justify-center px-0",
                  active
                    ? "archguard-sidebar-link--active bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_0_0_var(--sidebar-primary)]"
                    : "text-sidebar-foreground/75",
                )}
              >
                <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
                <span className={cn("min-w-0 whitespace-nowrap", sidebarCollapsed && "hidden")}>{item.label}</span>
              </Link>
            );
          })}
          {!user && <>
            <Link to="/login" className={cn("archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-sidebar-foreground/75 transition-colors", sidebarCollapsed && "justify-center px-0")}>
              <LogIn className="size-4 shrink-0" />
              <span className={cn("whitespace-nowrap", sidebarCollapsed && "hidden")}>Login</span>
            </Link>
            <Link to="/signup" className={cn("archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-sidebar-foreground/75 transition-colors", sidebarCollapsed && "justify-center px-0")}>
              <UserPlus className="size-4 shrink-0" />
              <span className={cn("whitespace-nowrap", sidebarCollapsed && "hidden")}>Sign Up</span>
            </Link>
          </>}
        </nav>

        <button
          type="button"
          onClick={() => setSidebarCollapsed((value) => !value)}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="mx-2 mb-2 flex h-8 items-center justify-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent"
        >
          {sidebarCollapsed ? "›" : "‹"}
        </button>
        <div className="sidebar-theme px-2 pb-2">
          {user ? (
            <Link
              to="/profile"
              className={cn("sidebar-user-chip mb-1 flex min-w-0 items-center gap-2 rounded-md px-3 py-2 text-sidebar-foreground transition-colors hover:bg-sidebar-accent", sidebarCollapsed && "justify-center px-0")}
              aria-label={`Open profile for ${sidebarUserLabel}`}
              title={sidebarUserLabel}
            >
              <Avatar className="size-7 shrink-0 rounded-full border border-primary/20">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  {sidebarUserInitial}
                </AvatarFallback>
              </Avatar>
              {sidebarUserLabel ? (
                <span className={cn("sidebar-user-name min-w-0 truncate text-[13px] font-medium", sidebarCollapsed && "hidden")}>
                  {sidebarUserLabel}
                </span>
              ) : null}
            </Link>
          ) : null}
          <button
            onClick={toggleAppTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className={cn("archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-sidebar-foreground/75 transition-colors", sidebarCollapsed && "justify-center px-0")}
          >
            {theme === "dark" ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />}
            <span className={cn("whitespace-nowrap", sidebarCollapsed && "hidden")}>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </button>
        </div>

        <div className={cn("border-t border-sidebar-border p-3", sidebarCollapsed && "hidden")}>
          <div className="archguard-sidebar-note rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-3">
            <p className="text-[11px] leading-relaxed text-sidebar-foreground/80">
              <span className="font-medium text-sidebar-foreground/95">Rule Engine decides.</span> AI explains.
              Scores are deterministic.
            </p>
          </div>
        </div>
      </aside>

      {isDesigner && (
        <button
          type="button"
          aria-label="Close navigation"
          aria-hidden={!designerSidebarOpen}
          tabIndex={designerSidebarOpen ? 0 : -1}
          onClick={toggleDesignerSidebar}
          className={cn(
            "fixed bottom-0 left-0 right-0 top-16 z-40 bg-black/30 transition-opacity duration-300 ease-in-out motion-reduce:transition-none md:hidden",
            designerSidebarOpen ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
      )}

      <main className="relative z-0 isolate flex min-w-0 flex-1 flex-col overflow-hidden">
        <DesignerNavigationContext.Provider
          value={isDesigner
            ? {
                open: isDesktopViewport
                  ? !sidebarCollapsed
                  : designerSidebarOpen,
                toggle: toggleDesignerSidebar,
              }
            : null}
        >
          {children}
        </DesignerNavigationContext.Provider>
      </main>

      <AuthDialog open={authOpen} mode={authMode} onOpenChange={setAuthOpen} />
    </div>
  );
}
