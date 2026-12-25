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
  LogOut,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { DesignerNavigationContext } from "@/lib/designerNavigation";
import AuthDialog from "@/components/ui/auth-modal";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  const [designerSidebarOpen, setDesignerSidebarOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authOpen, setAuthOpen] = useState(false);
  const displayName = user?.name.trim() || "";
  const sidebarUserLabel = displayName && !displayName.includes("@") ? displayName : null;
  const sidebarUserInitials = (displayName || user?.email.trim() || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

  const toggleAppTheme = () => {
    const nextCanvasTheme = theme === "dark" ? "light" : "dark";
    toggleTheme();
    try {
      window.localStorage.setItem(CANVAS_THEME_STORAGE_KEY, nextCanvasTheme);
      window.dispatchEvent(
        new CustomEvent(CANVAS_THEME_EVENT, { detail: nextCanvasTheme }),
      );
    } catch {
      // Ignore storage/event failures in restricted environments.
    }
  };

  const toggleDesignerSidebar = () => {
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
          "archguard-sidebar w-[var(--sidebar-width)] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[transform,opacity] duration-300 ease-in-out motion-reduce:transition-none",
          isDesigner
            ? cn(
                "fixed bottom-0 left-0 top-16 z-50 flex shadow-xl",
                designerSidebarOpen
                  ? "translate-x-0 opacity-100"
                  : "-translate-x-full pointer-events-none opacity-0",
              )
            : "hidden md:flex",
        )}
      >
        <div className="flex items-center gap-2.5 px-4 py-4">
          <div className="flex shrink-0 items-center justify-center">
            <img src="/ArchGuard_Logo.png" alt="ArchGuard Logo" className="sidebar-logo h-9 w-auto object-contain" />
          </div>
          <div className="leading-tight">
            <div className="sidebar-brand-title text-sm font-semibold tracking-tight">ArchGuard AI</div>
            <div className="sidebar-brand-subtitle text-[11px] text-muted-foreground">Architecture Review</div>
          </div>
        </div>

        <nav className="sidebar-nav min-h-0 flex-1 space-y-0.5 overflow-hidden px-2 py-2">
          {NAV.filter((item) => item.to !== "/profile" || Boolean(user)).map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "archguard-sidebar-link flex min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                  active
                    ? "archguard-sidebar-link--active bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_0_0_var(--sidebar-primary)]"
                    : "text-sidebar-foreground/75",
                )}
              >
                <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
                <span className="min-w-0 whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
          {!user && <>
            <Link to="/login" className="archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-sidebar-foreground/75 transition-colors">
              <LogIn className="size-4 shrink-0" />
              <span className="whitespace-nowrap">Login</span>
            </Link>
            <Link to="/signup" className="archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-sidebar-foreground/75 transition-colors">
              <UserPlus className="size-4 shrink-0" />
              <span className="whitespace-nowrap">Sign Up</span>
            </Link>
          </>}
        </nav>

        <div className="sidebar-theme px-2 pb-2">
          {user ? (
            <Link
              to="/profile"
              className="sidebar-user-chip mb-1 flex min-w-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
              aria-label={`Open profile for ${sidebarUserLabel ?? (displayName || user.email)}`}
              title={sidebarUserLabel ?? user.email}
            >
              <Avatar className="size-8 shrink-0 border border-primary/20">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  {sidebarUserInitials}
                </AvatarFallback>
              </Avatar>
              {sidebarUserLabel ? (
                <span className="sidebar-user-name min-w-0 truncate text-xs font-medium">
                  {sidebarUserLabel}
                </span>
              ) : null}
            </Link>
          ) : null}
          <button
            onClick={toggleAppTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="archguard-sidebar-link flex w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-sidebar-foreground/75 transition-colors"
          >
            {theme === "dark" ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />}
            <span className="whitespace-nowrap">{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </button>
        </div>

        <div className="border-t border-sidebar-border p-3">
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
            "fixed bottom-0 left-0 right-0 top-16 z-40 bg-black/30 transition-opacity duration-300 ease-in-out motion-reduce:transition-none",
            designerSidebarOpen ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
      )}

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {pathname !== "/dashboard" && !isDesigner ? <AuthStatus /> : null}
        <DesignerNavigationContext.Provider
          value={isDesigner ? { open: designerSidebarOpen, toggle: toggleDesignerSidebar } : null}
        >
          {children}
        </DesignerNavigationContext.Provider>
      </main>

      <AuthDialog open={authOpen} mode={authMode} onOpenChange={setAuthOpen} />
    </div>
  );
}

function AuthStatus({ showName = true }: { showName?: boolean }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";
  return (
    <div className="flex items-center justify-end border-b border-border px-4 py-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Open account menu">
            <Avatar className="size-8 border border-primary/20"><AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{initials}</AvatarFallback></Avatar>
            {showName ? (
              <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
                {user.name}
              </span>
            ) : null}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            {showName ? <p className="truncate text-sm font-medium">{user.name}</p> : null}
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/profile"><CircleUserRound />Profile</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/history"><History />Previous work</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => logout()} className="text-destructive focus:text-destructive"><LogOut />Log out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
