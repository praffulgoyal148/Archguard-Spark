import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { DesignerWorkspace } from "@/components/designer/DesignerWorkspace";
import { SetupScreen } from "@/components/designer/SetupScreen";
import type { ProjectContext } from "@/lib/ruleEngine";
import { clearSession, loadContext, saveContext, saveGraph } from "@/lib/session";
import { useAuth } from "@/hooks/useAuth";
import { API_URL } from "@/lib/api";

const TITLE = "Architecture Designer — ArchGuard AI";
const DESCRIPTION =
  "Design AWS, Azure or GCP architectures on a drag-and-drop canvas and review them with a deterministic security, scalability and reliability rule engine.";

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
      if (!authReady) return;
      setRestored(false);
      setRestoreError(null);
      setInviteAuthRequired(false);
      const inviteToken = new URLSearchParams(searchStr).get("invite") ?? undefined;
      setCollaborationInviteToken(inviteToken);

      if (inviteToken) {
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
      let nextContext = localContext;

      if (authenticated && user) {
        try {
          const response = await fetch(`${API_URL}/api/project`, {
            credentials: "include",
          });
          if (response.ok) {
            const data = await response.json() as {
              project?: { context?: ProjectContext; graph?: { nodes: unknown[]; edges: unknown[] } } | null;
            };
            if (data.project?.context) {
              nextContext = data.project.context;
              saveContext(nextContext);
              if (data.project.graph) {
                saveGraph(data.project.graph);
              }
            }
          }
        } catch {
          // The account-scoped browser copy remains the offline fallback.
        }
      }

      if (!cancelled) {
        setCtx(nextContext);
        setRestored(true);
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

  if (!authenticated || !user) {
    const redirect = encodeURIComponent("/designer");
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold">Sign in to design architectures</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Create an account or sign in before building and reviewing a project.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <a
                href={`/login?redirect=${redirect}`}
                className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Sign in
              </a>
              <a
                href={`/signup?redirect=${redirect}`}
                className="inline-flex items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Create account
              </a>
            </div>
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
        <DesignerWorkspace
          ctx={ctx}
          {...(collaborationInviteToken ? { collaborationInviteToken } : {})}
          onEditContext={() => setEditing(true)}
          onNewProject={() => {
            clearSession();
            setCtx(null);
            setEditing(false);
          }}
        />
      )}
    </AppShell>
  );
}
