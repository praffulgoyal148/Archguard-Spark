import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, LoaderCircle, LockKeyhole, RefreshCw, ShieldCheck, Users, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { API_URL } from "@/lib/api";
import { PAGE_META } from "@/lib/pageMeta";
import { loadContext } from "@/lib/session";
import type { ProjectContext } from "@/lib/ruleEngine";

const meta = PAGE_META["team"]!;

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: meta.title },
      { name: "description", content: meta.description },
      { property: "og:title", content: meta.title },
      { property: "og:description", content: meta.description },
    ],
  }),
  component: Page,
});

type ShareState = "loading" | "enabled" | "disabled" | "unavailable";

function Page() {
  const { user } = useAuth();
  const [project, setProject] = useState<ProjectContext | null>(null);
  const [shareState, setShareState] = useState<ShareState>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const localContext = loadContext();
    setProject(localContext);

    if (!user) return () => { cancelled = true; };
    void fetch(`${API_URL}/api/project`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json() as { project?: { context?: ProjectContext } | null };
        if (!cancelled && data.project?.context) setProject(data.project.context);
      })
      .catch(() => {
        // Local project context remains available when the API is offline.
      });
    return () => { cancelled = true; };
  }, [user?.id]);

  const refreshShareState = useCallback(async () => {
    if (!user) {
      setShareState("disabled");
      return;
    }
    if (!project?.workspaceId) {
      setShareState("unavailable");
      return;
    }
    setShareState("loading");
    try {
      const response = await fetch(
        `${API_URL}/api/workspaces/${encodeURIComponent(project.workspaceId)}/share-status`,
        { credentials: "include" },
      );
      if (!response.ok) {
        setShareState("unavailable");
        return;
      }
      const data = await response.json() as { enabled?: boolean };
      setShareState(data.enabled ? "enabled" : "disabled");
    } catch {
      setShareState("unavailable");
    }
  }, [project?.workspaceId, user]);

  useEffect(() => {
    void refreshShareState();
  }, [refreshShareState]);

  async function createInvite() {
    if (!user) {
      window.location.href = "/login?redirect=%2Fteam";
      return;
    }
    if (!project?.workspaceId) {
      toast.error("Open or create a project in Architecture Designer first.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(
        `${API_URL}/api/workspaces/${encodeURIComponent(project.workspaceId)}/invite`,
        { method: "POST", credentials: "include" },
      );
      const data = await response.json() as { inviteToken?: string; message?: string };
      if (!response.ok || !data.inviteToken) {
        throw new Error(data.message || "Could not create an editor invite.");
      }

      const inviteUrl = new URL("/designer", window.location.origin);
      inviteUrl.searchParams.set("invite", data.inviteToken);
      try {
        await navigator.clipboard.writeText(inviteUrl.toString());
        toast.success("Editor invite link copied", {
          description: "The invited teammate must sign in to edit this project.",
        });
      } catch {
        window.prompt("Copy this editor invite link", inviteUrl.toString());
        toast.success("Editor invite link created");
      }
      setShareState("enabled");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create an editor invite.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvite() {
    if (!user || !project?.workspaceId) return;
    if (!window.confirm("Stop sharing this project? Anyone editing through its invite will be disconnected.")) return;

    setBusy(true);
    try {
      const response = await fetch(
        `${API_URL}/api/workspaces/${encodeURIComponent(project.workspaceId)}/invite`,
        { method: "DELETE", credentials: "include" },
      );
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message || "Could not revoke editor access.");
      setShareState("disabled");
      toast.success("Project sharing stopped. Existing editors were disconnected.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not revoke editor access.");
    } finally {
      setBusy(false);
    }
  }

  const statusLabel = shareState === "loading"
    ? "Checking access"
    : shareState === "enabled"
      ? "Invite access enabled"
      : shareState === "unavailable"
        ? "Project access unavailable"
        : "Private project";

  return (
    <AppShell>
      <PageHeader title={meta.heading} subtitle={meta.subtitle} />
      <div className="team-page flex-1 overflow-y-auto bg-muted/20 p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Users className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight">Collaborate on an architecture</h2>
                  <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                    Invite a teammate to edit the active project with you. Changes sync live while both editors are connected.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium">
                <span className={`size-2 rounded-full ${shareState === "enabled" ? "bg-emerald-500" : shareState === "unavailable" ? "bg-amber-500" : "bg-muted-foreground/50"}`} />
                {statusLabel}
              </span>
            </div>

            <div className="mt-5 grid gap-3 rounded-xl border border-border bg-muted/25 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Active project</p>
                {project ? (
                  <>
                    <h3 className="mt-1 truncate text-sm font-semibold">{project.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{project.cloud.toUpperCase()} · {project.pattern} · {project.industry}</p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">No active project is saved on this device.</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/designer">{project ? "Open project" : "Create a project"}<ArrowUpRight className="size-3.5" /></Link>
                </Button>
                {user && project?.workspaceId && (
                  <Button variant="ghost" size="sm" onClick={() => void refreshShareState()} disabled={shareState === "loading"} aria-label="Refresh sharing status">
                    <RefreshCw className={`size-3.5 ${shareState === "loading" ? "animate-spin" : ""}`} />Refresh
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={() => void createInvite()} disabled={busy || (Boolean(user) && !project?.workspaceId)}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : shareState === "enabled" ? <Copy className="size-4" /> : <UserPlus className="size-4" />}
                {user ? (shareState === "enabled" ? "Create new invite link" : "Invite editor") : "Sign in to invite"}
              </Button>
              {shareState === "enabled" && user && (
                <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => void revokeInvite()} disabled={busy}>
                  <LockKeyhole className="size-4" />Stop sharing
                </Button>
              )}
              {!user && <p className="text-xs text-muted-foreground">Sign in as the project owner to manage editor access.</p>}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">How project access works</h2>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">1</span><span>Create an invite for the active architecture. Creating a replacement invite revokes the previous link.</span></li>
                <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">2</span><span>Share the copied link with a teammate. They must sign in before opening the project.</span></li>
                <li className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">3</span><span>Revoke access here whenever the project should return to private editing.</span></li>
              </ol>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <Check className="size-4 text-primary" />
                <h2 className="text-sm font-semibold">Shared review workflow</h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Use the live canvas together to review service placement and connections. Run Architecture Review when the design is ready, then use Reports to create a project-specific review or compliance document.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild><Link to="/designer">Open Architecture Designer<ArrowUpRight className="size-3.5" /></Link></Button>
                <Button variant="ghost" size="sm" asChild><Link to="/reports">View Reports<ArrowUpRight className="size-3.5" /></Link></Button>
              </div>
              <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                Invite links grant editor access to this one active project and stop working when revoked or replaced.
              </p>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
