import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SetupScreen } from "@/components/designer/SetupScreen";
import type { ProjectContext } from "@/lib/ruleEngine";
import { clearSession, loadContext, saveContext, saveGraph } from "@/lib/session";
import { useAuth } from "@/hooks/useAuth";
import { API_URL } from "@/lib/api";

const TITLE = "Architecture Designer — ArchGuard AI";
const DESCRIPTION =
  "Design AWS, Azure or GCP architectures on a drag-and-drop canvas and review them with a deterministic security, scalability and reliability rule engine.";

const DesignerWorkspace = lazy(() =>
  import("@/components/designer/DesignerWorkspace").then((module) => ({ default: module.DesignerWorkspace })),
);

export const Route = createFileRoute("/designer")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: DesignerPage,
});

function DesignerPage() {
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  const [ctx, setCtx] = useState<ProjectContext | null>(null);
  const [editing, setEditing] = useState(false);
  const [restored, setRestored] = useState(false);
  const { user, authenticated, ready: authReady } = useAuth();
  const [collaborationInviteToken, setCollaborationInviteToken] = useState<string | undefined>();
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [inviteAuthRequired, setInviteAuthRequired] = useState(false);

  // Restore the active project so navigating away and back never resets setup.
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      const inviteToken = new URLSearchParams(searchStr).get("invite") ?? undefined;
      setCollaborationInviteToken(inviteToken);

      if (inviteToken) {
        if (!authReady) return;
        setRestored(false);
        setRestoreError(null);
        setInviteAuthRequired(false);
        if (!authenticated || !user) {
          setRestoreError("Sign in or create an account to accept this project invite.");
          setRestored(true);
          return;
        }

        try {
          const response = await fetch(
            `${API_URL}/api/workspaces/invite/${encodeURIComponent(inviteToken)}`,
            { credentials: "include" },
          );
          if (response.status === 401) {
            if (!cancelled) setInviteAuthRequired(true);
            throw new Error("Your sign-in session has expired. Sign in again to accept this invite.");
          }
          const data = await response.json() as {
            message?: string;
            project?: { context?: ProjectContext };
          };
          if (!response.ok || !data.project?.context) {
            throw new Error(data.message || "This invite link is invalid or has been revoked.");
          }
          if (!cancelled) setCtx(data.project.context);
        } catch (error) {
          if (!cancelled) {
            setCtx(null);
            setRestoreError(error instanceof Error ? error.message : "Could not open this invite.");
          }
        } finally {
          if (!cancelled) setRestored(true);
        }
        return;
      }

      const localContext = loadContext();
      if (!cancelled) {
        setCtx(localContext);
        setRestoreError(null);
        setRestored(true);
      }

      // A first-time or newly authenticated account may have a server project
      // but no account-scoped browser copy yet. Restore it in the background so
      // a saved local project never waits on API latency before becoming usable.
      if (!localContext && authReady && authenticated && user) {
        try {
          const response = await fetch(`${API_URL}/api/project`, { credentials: "include" });
          if (!response.ok) return;
          const data = await response.json() as {
            project?: { context?: ProjectContext; graph?: { nodes: unknown[]; edges: unknown[] } } | null;
          };
          if (!cancelled && data.project?.context) {
            saveContext(data.project.context);
            if (data.project.graph) saveGraph(data.project.graph);
            setCtx(data.project.context);
          }
        } catch {
          // The local setup screen remains available when the API is offline.
        }
      }
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, [authReady, authenticated, searchStr, user?.id]);

  if (!restored) return <AppShell>{null}</AppShell>;

  if (collaborationInviteToken && (!ctx || restoreError)) {
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold">Project invite</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {restoreError ?? "Loading the shared project..."}
            </p>
            {(!authenticated || !user || inviteAuthRequired) && (
              <a
                href={`/login?redirect=${encodeURIComponent(`/designer?invite=${encodeURIComponent(collaborationInviteToken)}`)}`}
                className="mt-4 inline-flex text-sm font-medium text-primary hover:underline"
              >
                {inviteAuthRequired ? "Sign in again to accept invite" : "Sign in to accept invite"}
              </a>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {!ctx || editing ? (
        <SetupScreen
          {...(ctx ? { initial: ctx } : {})}
          onStart={(next) => {
            const sharedWorkspaceId = typeof window === "undefined"
              ? undefined
              : new URLSearchParams(window.location.search).get("workspace") || undefined;
            const project = {
              ...next,
              workspaceId: sharedWorkspaceId ?? next.workspaceId ?? crypto.randomUUID(),
            };
            setCtx(project);
            saveContext(project);
            setEditing(false);
          }}
          {...(ctx ? { onCancel: () => setEditing(false) } : {})}
        />
      ) : (
        <Suspense fallback={<DesignerLoading />}>
          <DesignerWorkspace
            ctx={ctx}
            {...(collaborationInviteToken ? { collaborationInviteToken } : {})}
            onEditContext={() => setEditing(true)}
            onNewProject={() => {
              void clearSession();
              setCtx(null);
              setEditing(false);
            }}
          />
        </Suspense>
      )}
    </AppShell>
  );
}

function DesignerLoading() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-muted/20 p-6" role="status" aria-live="polite">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="size-8 animate-pulse rounded-lg bg-primary/15" />
          <span className="h-4 w-48 animate-pulse rounded bg-muted" />
        </div>
        <div className="mt-5 h-36 animate-pulse rounded-xl bg-muted/70" />
        <p className="mt-3 text-center text-xs text-muted-foreground">Opening Architecture Designer…</p>
      </div>
    </div>
  );
}
