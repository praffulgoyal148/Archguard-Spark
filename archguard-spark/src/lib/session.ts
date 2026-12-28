import type { ProjectContext } from "./ruleEngine";
import type { AnalysisResult } from "./ruleEngine";
import { API_URL } from "./api";

const CTX_KEY = "archguard.project.context";
const GRAPH_KEY = "archguard.project.graph";
const ARCHIVE_KEY = "archguard.projects.archive";
const CANVAS_LOCK_KEY = "archguard-canvas-locked";
const AUTH_KEY = "archguard.auth.user";
const LAST_USER_KEY = "archguard.auth.lastUser";
const REVIEW_KEY = "archguard.projects.reviews";

// A workspace normally saves its latest graph during unmount. Creating a new
// project intentionally invalidates that snapshot, so the next unmount must
// not write the previous project's graph back after clearSession().
let suppressNextGraphSave = false;

export interface StoredGraph {
  nodes: unknown[];
  edges: unknown[];
}

export interface ArchivedProject {
  id: string;
  context: ProjectContext;
  graph: StoredGraph;
  archivedAt: string;
}

export interface ReviewRecord {
  id: string;
  projectName: string;
  version: number;
  change: string;
  delta: number;
  reviewedAt: string;
  score: number;
  maturity: string;
  result: AnalysisResult;
  graph: StoredGraph;
}

const accountKey = (baseKey: string) => {
  if (typeof window === "undefined") return baseKey;
  try {
    const raw = window.localStorage.getItem(AUTH_KEY);
    if (raw) {
      const user = JSON.parse(raw) as { id?: string };
      if (user.id) return `${baseKey}.user.${encodeURIComponent(user.id)}`;
    }

    const lastRaw = window.localStorage.getItem(LAST_USER_KEY);
    if (lastRaw) {
      const lastUser = JSON.parse(lastRaw) as { id?: string };
      if (lastUser.id) return `${baseKey}.user.${encodeURIComponent(lastUser.id)}`;
    }

    return `${baseKey}.guest`;
  } catch {
    return `${baseKey}.guest`;
  }
};

export const getLastAccountId = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(AUTH_KEY) ??
      window.localStorage.getItem(LAST_USER_KEY);
    if (!raw) return null;
    const account = JSON.parse(raw) as { id?: string };
    return account.id ?? null;
  } catch {
    return null;
  }
};

const isSignedIn = () => {
  if (typeof window === "undefined") return false;
  return Boolean(read<{ id?: string }>(AUTH_KEY)?.id);
};

const deleteFromServer = async (path: string) => {
  if (!isSignedIn()) return;
  const response = await fetch(`${API_URL}${path}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) {
    const message = response.status === 401
      ? "Your session expired. Please sign in again and retry."
      : response.status === 404
        ? "The auth backend needs restarting to enable review deletion."
        : "Could not delete the saved data. Please try again.";
    throw new Error(message);
  }
};

const read = <T,>(key: string): T | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

const write = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — session stays in memory only */
  }
};

/** Back-fill defaults for new fields added after initial release. */
const migrateContext = (ctx: ProjectContext | null): ProjectContext | null => {
  if (!ctx) return null;
  // Use Object.assign to avoid duplicate-key TS error with exactOptionalPropertyTypes
  return Object.assign(
    { traffic: "10K RPS", availability: "99.9%", consistency: "Strong", latency: "<100ms" },
    ctx,
  ) as ProjectContext;
};

export const loadContext = () => migrateContext(read<ProjectContext>(accountKey(CTX_KEY)));

export const saveContext = (ctx: ProjectContext) => {
  write(accountKey(CTX_KEY), ctx);
  saveProjectToServer(ctx, loadGraph());
};
export const loadGraph = () => read<StoredGraph>(accountKey(GRAPH_KEY));
export const saveGraph = (graph: StoredGraph) => {
  write(accountKey(GRAPH_KEY), graph);
  saveProjectToServer(loadContext(), graph);
};
/** Persist a new project as one complete snapshot before opening the Designer. */
export const saveProject = async (context: ProjectContext, graph: StoredGraph) => {
  write(accountKey(CTX_KEY), context);
  write(accountKey(GRAPH_KEY), graph);
  await saveProjectToServer(context, graph);
};
export const loadArchive = () => read<ArchivedProject[]>(accountKey(ARCHIVE_KEY)) ?? [];
export const loadReviews = () => read<ReviewRecord[]>(accountKey(REVIEW_KEY)) ?? [];

export const deleteReviewRecord = async (id: string) => {
  await deleteFromServer(`/api/reviews/${encodeURIComponent(id)}`);
  write(accountKey(REVIEW_KEY), loadReviews().filter((review) => review.id !== id));
};

export const deleteAllReviewRecords = async () => {
  await deleteFromServer("/api/reviews");
  write(accountKey(REVIEW_KEY), []);
};

export const deleteProjectRecord = async (id: string) => {
  if (id === "active") {
    await deleteFromServer("/api/project");
    if (typeof window !== "undefined") {
      suppressNextGraphSave = true;
      window.localStorage.removeItem(accountKey(CTX_KEY));
      window.localStorage.removeItem(accountKey(GRAPH_KEY));
      window.localStorage.removeItem(accountKey(CANVAS_LOCK_KEY));
    }
    return;
  }

  await deleteFromServer(`/api/projects/${encodeURIComponent(id)}`);
  write(accountKey(ARCHIVE_KEY), loadArchive().filter((project) => project.id !== id));
};

export const deleteAllProjectRecords = async () => {
  await deleteFromServer("/api/projects");
  if (typeof window !== "undefined") {
    suppressNextGraphSave = true;
    window.localStorage.removeItem(accountKey(CTX_KEY));
    window.localStorage.removeItem(accountKey(GRAPH_KEY));
    window.localStorage.removeItem(accountKey(ARCHIVE_KEY));
    window.localStorage.removeItem(accountKey(CANVAS_LOCK_KEY));
  }
};

export const saveReview = (
  context: ProjectContext,
  graph: StoredGraph,
  result: AnalysisResult,
) => {
  const records = loadReviews();
  const previous = records[0];
  const record: ReviewRecord = {
    id: crypto.randomUUID(),
    projectName: context.name || "Untitled architecture",
    version: (previous?.version ?? 0) + 1,
    change: "Architecture review",
    delta: previous ? result.overall - previous.score : 0,
    reviewedAt: new Date().toISOString(),
    score: result.overall,
    maturity: result.maturity,
    result,
    graph,
  };
  const next = [record, ...records];
  write(accountKey(REVIEW_KEY), next);

  if (typeof window !== "undefined") {
    void fetch(`${API_URL}/api/reviews`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review: record }),
    }).catch(() => {});
  }
};

export const saveProjectToServer = (
  context: ProjectContext | null,
  graph: StoredGraph | null,
) : Promise<void> => {
  if (typeof window === "undefined" || !isSignedIn()) return Promise.resolve();
  return fetch(`${API_URL}/api/project`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project: context ? { context, graph: graph ?? { nodes: [], edges: [] } } : null,
    }),
  }).then((response) => {
    if (!response.ok) throw new Error("The template could not be synced to your account. Please retry.");
  }).catch((error: unknown) => {
    // Keep local projects usable when the API is unavailable. The caller can
    // still open the exact snapshot that was written to local storage.
    console.warn("Project sync failed; using the saved local project.", error);
  });
};

export const shouldSaveGraphOnUnmount = () => {
  if (!suppressNextGraphSave) return true;
  suppressNextGraphSave = false;
  return false;
};

export const clearSession = async () => {
  if (typeof window === "undefined") return;
  const context = loadContext();
  const graph = loadGraph();
  if (context && graph) {
    const archived = read<ArchivedProject[]>(accountKey(ARCHIVE_KEY)) ?? [];
    const nextArchive = [
      ...archived,
      { id: crypto.randomUUID(), context, graph, archivedAt: new Date().toISOString() },
    ];
    write(accountKey(ARCHIVE_KEY), nextArchive);
    if (typeof window !== "undefined") {
      void fetch(`${API_URL}/api/projects/archive`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project: nextArchive[nextArchive.length - 1] }),
      }).catch(() => {});
    }
  }
  suppressNextGraphSave = true;
  window.localStorage.removeItem(accountKey(CTX_KEY));
  window.localStorage.removeItem(accountKey(GRAPH_KEY));
  window.localStorage.removeItem(accountKey(CANVAS_LOCK_KEY));

  if (typeof window !== "undefined") {
    await fetch(`${API_URL}/api/project`, {
      method: "DELETE",
      credentials: "include",
    }).catch(() => {});
  }
};
