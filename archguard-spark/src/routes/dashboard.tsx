import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  FolderKanban,
  Gauge,
  Layers3,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Workflow,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { API_URL } from "@/lib/api";
import { analyzeStoredArchitecture } from "@/lib/architectureGraph";
import { cn } from "@/lib/utils";
import {
  loadArchive,
  loadContext,
  loadGraph,
  loadReviews,
  type ArchivedProject,
  type ReviewRecord,
  type StoredGraph,
} from "@/lib/session";
import type { Maturity, ProjectContext } from "@/lib/ruleEngine";

const TITLE = "Dashboard — ArchGuard AI";
const DESCRIPTION =
  "Track architecture scores, open rule violations and review activity across every cloud project you own.";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: DashboardPage,
});

interface DashboardArchitecture {
  id: string;
  context: ProjectContext;
  graph?: StoredGraph;
  active: boolean;
  archivedAt?: string;
}

interface DashboardSnapshot {
  ownerId: string | null;
  architectures: DashboardArchitecture[];
  reviews: ReviewRecord[];
}

const EMPTY_SNAPSHOT: DashboardSnapshot = {
  ownerId: null,
  architectures: [],
  reviews: [],
};

const MATURITY_LEVELS: {
  label: Maturity;
  range: string;
  color: string;
}[] = [
  { label: "Beginner", range: "Below 45", color: "bg-slate-400" },
  { label: "Startup Ready", range: "45–67", color: "bg-amber-400" },
  { label: "Production Ready", range: "68–81", color: "bg-sky-400" },
  { label: "Enterprise Ready", range: "82–91", color: "bg-emerald-500" },
  { label: "FAANG-Scale Architecture", range: "92+", color: "bg-primary" },
];

const STAT_TONES = {
  blue: "bg-sky-500/10 text-sky-600 dark:text-sky-300",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  red: "bg-red-500/10 text-red-600 dark:text-red-300",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-300",
};

function projectKey(name: string) {
  return name.trim().toLowerCase() || "untitled architecture";
}

function createSnapshot(
  ownerId: string,
  activeContext: ProjectContext | null,
  activeGraph: StoredGraph | null,
  archived: ArchivedProject[],
  reviews: ReviewRecord[],
): DashboardSnapshot {
  const architectures: DashboardArchitecture[] = [];

  if (activeContext) {
    architectures.push({
      id: "active",
      context: activeContext,
      graph: activeGraph ?? undefined,
      active: true,
    });
  }

  const recentArchived = [...archived].sort(
    (left, right) => new Date(right.archivedAt).getTime() - new Date(left.archivedAt).getTime(),
  );
  for (const project of recentArchived) {
    architectures.push({
      id: project.id,
      context: project.context,
      graph: project.graph,
      active: false,
      archivedAt: project.archivedAt,
    });
  }

  return { ownerId, architectures, reviews };
}

function readLocalSnapshot(ownerId: string) {
  return createSnapshot(ownerId, loadContext(), loadGraph(), loadArchive(), loadReviews());
}

function latestReviewsByProject(reviews: ReviewRecord[]) {
  const ordered = [...reviews].sort(
    (left, right) => new Date(right.reviewedAt).getTime() - new Date(left.reviewedAt).getTime(),
  );
  const latest = new Map<string, ReviewRecord>();

  for (const review of ordered) {
    const key = projectKey(review.projectName);
    if (!latest.has(key)) latest.set(key, review);
  }

  return latest;
}

function maturityForScore(score: number): Maturity {
  if (score >= 92) return "FAANG-Scale Architecture";
  if (score >= 82) return "Enterprise Ready";
  if (score >= 68) return "Production Ready";
  if (score >= 45) return "Startup Ready";
  return "Beginner";
}

function DashboardPage() {
  const { user, ready } = useAuth();
  const userId = user?.id ?? null;
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    if (!ready) return;

    if (!userId) {
      setSnapshot(EMPTY_SNAPSHOT);
      setLoadError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setSnapshot(readLocalSnapshot(userId));
    setLoadError(null);
    setLoading(true);

    void Promise.all([
      fetch(`${API_URL}/api/project`, { credentials: "include" }),
      fetch(`${API_URL}/api/projects`, { credentials: "include" }),
      fetch(`${API_URL}/api/reviews`, { credentials: "include" }),
    ])
      .then(async ([activeResponse, projectsResponse, reviewsResponse]) => {
        const failedResponse = [activeResponse, projectsResponse, reviewsResponse].find(
          (response) => !response.ok,
        );
        if (failedResponse) {
          throw new Error(`Dashboard data request failed (${failedResponse.status}).`);
        }

        const [activeData, projectsData, reviewsData] = await Promise.all([
          activeResponse.json() as Promise<{
            project?: { context?: ProjectContext; graph?: StoredGraph } | null;
          }>,
          projectsResponse.json() as Promise<{ projects?: ArchivedProject[] }>,
          reviewsResponse.json() as Promise<{ reviews?: ReviewRecord[] }>,
        ]);

        if (cancelled) return;
        setSnapshot(
          createSnapshot(
            userId,
            activeData.project?.context ?? null,
            activeData.project?.graph ?? null,
            projectsData.projects ?? [],
            reviewsData.reviews ?? [],
          ),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            "Could not sync your dashboard with the server. Showing saved data from this browser.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, userId, refreshVersion]);

  const data = userId && snapshot.ownerId === userId ? snapshot : EMPTY_SNAPSHOT;
  const latestReviewMap = useMemo(() => latestReviewsByProject(data.reviews), [data.reviews]);
  const currentProjectNames = useMemo(
    () => new Set(data.architectures.map((project) => projectKey(project.context.name))),
    [data.architectures],
  );
  const portfolioReviews = useMemo(
    () =>
      [...latestReviewMap.entries()]
        .filter(([name]) => currentProjectNames.has(name))
        .map(([, review]) => review),
    [currentProjectNames, latestReviewMap],
  );

  const portfolioScore = portfolioReviews.length
    ? Math.round(
        portfolioReviews.reduce((total, review) => total + review.score, 0) /
          portfolioReviews.length,
      )
    : 0;
  const criticalFindingCount = portfolioReviews.reduce(
    (total, review) =>
      total +
      review.result.issues.filter((issue) => issue.rule.severity === "critical" && !issue.passed)
        .length,
    0,
  );
  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

  const stats = [
    {
      label: "Active architectures",
      value: String(data.architectures.length),
      detail: "Saved in your portfolio",
      icon: Boxes,
      tone: "blue" as const,
      to: "/projects" as const,
    },
    {
      label: "Average score",
      value: String(portfolioScore),
      detail: "Latest review per architecture",
      icon: TrendingUp,
      tone: "green" as const,
      to: "/history" as const,
    },
    {
      label: "Open critical findings",
      value: String(criticalFindingCount),
      detail: "From the latest project reviews",
      icon: ShieldAlert,
      tone: "red" as const,
      to: "/history" as const,
    },
    {
      label: "Reviews run",
      value: String(data.reviews.length),
      detail: "Across your account",
      icon: Workflow,
      tone: "amber" as const,
      to: "/history" as const,
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Dashboard"
        subtitle="Architecture health across your projects"
        actions={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRefreshVersion((version) => version + 1)}
              disabled={!ready || loading || !userId}
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
            {user ? (
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-lg px-1 py-1 text-left transition-colors hover:bg-accent"
                aria-label={`Open profile for ${user.name}`}
              >
                <Avatar className="size-8 border border-primary/20">
                  <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-28 truncate text-sm font-medium">
                  {user.name}
                </span>
              </Link>
            ) : null}
            <Button asChild size="sm">
              <Link to="/designer">
                <Plus className="size-3.5" />
                New architecture
              </Link>
            </Button>
          </div>
        }
      />
      <div className="flex-1 overflow-y-auto bg-muted/20 p-3 sm:p-4">
        <div className="mx-auto max-w-6xl space-y-3">
          {loadError && (
            <p
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              {loadError}
            </p>
          )}
          <OverviewHero
            architectureCount={data.architectures.length}
            portfolioScore={portfolioScore}
            reviewCount={portfolioReviews.length}
          />
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <StatCard key={stat.label} stat={stat} loading={!ready || loading} />
            ))}
          </div>
          <RecentArchitectures
            architectures={data.architectures}
            latestReviews={latestReviewMap}
            loading={!ready || loading}
          />
          <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr]">
            <ScoringCard />
            <MaturityCard reviews={portfolioReviews} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function OverviewHero({
  architectureCount,
  portfolioScore,
  reviewCount,
}: {
  architectureCount: number;
  portfolioScore: number;
  reviewCount: number;
}) {
  const portfolioMaturity = reviewCount > 0 ? maturityForScore(portfolioScore) : "No reviews yet";

  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-4 shadow-sm sm:p-5">
      <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            <Activity className="size-3.5" /> System pulse
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
            {architectureCount > 0
              ? "Your architecture portfolio is taking shape."
              : "Your architecture workspace is ready."}
          </h2>
          <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted-foreground">
            {architectureCount > 0
              ? `${architectureCount} architecture${architectureCount === 1 ? "" : "s"} saved. Your portfolio score is based on the latest review for each project.`
              : "Create your first architecture to see project health, review scores, and findings here."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {architectureCount > 0 ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/projects">
                  Review all projects <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="sm">
                  <Link to="/designer">
                    <Plus className="size-3.5" /> Create first architecture
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/templates">Explore templates</Link>
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 rounded-xl border border-border bg-background/60 p-3 backdrop-blur">
          <ScoreRing score={portfolioScore} />
          <div>
            <div className="text-[11px] text-muted-foreground">Portfolio score</div>
            <div className="mt-1 text-sm font-semibold">{portfolioMaturity}</div>
            <div className="mt-1 text-[10px] text-muted-foreground">
              {reviewCount > 0
                ? `Latest scores for ${reviewCount} architecture${reviewCount === 1 ? "" : "s"}`
                : "Run a review to get your first score"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ScoreRing({ score }: { score: number }) {
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setDisplayScore(score);
      return;
    }

    const start = performance.now();
    const duration = 750;
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(score * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  return (
    <div
      aria-label={`Portfolio score ${displayScore} out of 100`}
      className="relative flex size-[64px] items-center justify-center rounded-full transition-[background] duration-150"
      style={{
        background: `conic-gradient(var(--primary) ${displayScore * 3.6}deg, color-mix(in oklab, var(--primary) 12%, transparent) 0deg)`,
      }}
    >
      <div className="flex size-[52px] items-center justify-center rounded-full bg-card text-lg font-semibold tracking-tight">
        {displayScore}
      </div>
    </div>
  );
}

function StatCard({
  stat,
  loading,
}: {
  stat: {
    label: string;
    value: string;
    detail: string;
    icon: typeof Boxes;
    tone: keyof typeof STAT_TONES;
    to: "/projects" | "/history";
  };
  loading: boolean;
}) {
  const Icon = stat.icon;

  return (
    <Link
      to={stat.to}
      aria-label={`${stat.label}: ${stat.value}. Open details`}
      className="group rounded-xl border border-border bg-card p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] text-muted-foreground">{stat.label}</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight">
            {loading ? "—" : stat.value}
          </div>
        </div>
        <div
          className={cn(
            "flex size-8 items-center justify-center rounded-lg",
            STAT_TONES[stat.tone],
          )}
        >
          <Icon className="size-3.5" />
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span>{stat.detail}</span>
        <ArrowUpRight className="size-3 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

function RecentArchitectures({
  architectures,
  latestReviews,
  loading,
}: {
  architectures: DashboardArchitecture[];
  latestReviews: Map<string, ReviewRecord>;
  loading: boolean;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <Layers3 className="size-3.5 text-primary" /> Portfolio
          </div>
          <h2 className="mt-1 text-base font-semibold">Recent architectures</h2>
        </div>
        <Link
          to="/projects"
          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          View all <ArrowUpRight className="size-3" />
        </Link>
      </div>

      {architectures.length > 0 ? (
        <div className="divide-y divide-border">
          {architectures.slice(0, 5).map((project) => (
            <RecentArchitectureRow
              key={project.id}
              project={project}
              review={latestReviews.get(projectKey(project.context.name))}
            />
          ))}
        </div>
      ) : loading ? (
        <div className="p-8 text-center text-sm text-muted-foreground" aria-live="polite">
          Loading your saved architectures…
        </div>
      ) : (
        <div className="p-8 text-center">
          <FolderKanban className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-3 text-sm font-semibold">No architectures yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
            Your recent designs will appear here. Start with a blank canvas or choose a template.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild size="sm">
              <Link to="/designer">
                <Plus className="size-3.5" /> Create architecture
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/templates">Browse templates</Link>
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function RecentArchitectureRow({
  project,
  review,
}: {
  project: DashboardArchitecture;
  review: ReviewRecord | undefined;
}) {
  const analysis = project.graph
    ? analyzeStoredArchitecture(project.graph, project.context)
    : null;
  const score = analysis?.overall ?? review?.score;
  const maturity = analysis?.maturity ?? review?.maturity;
  const cloud =
    project.context.cloud === "gcp" ? "GCP" : project.context.cloud === "azure" ? "Azure" : "AWS";
  const cloudColor =
    cloud === "GCP"
      ? "bg-blue-500/10 text-blue-600 dark:text-blue-300"
      : cloud === "Azure"
        ? "bg-sky-500/10 text-sky-600 dark:text-sky-300"
        : "bg-orange-500/10 text-orange-600 dark:text-orange-300";
  const projectName = project.context.name || "Untitled architecture";

  return (
    <Link
      to="/projects"
      aria-label={`View ${projectName} in your projects`}
      className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold",
            cloudColor,
          )}
        >
          {cloud}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{projectName}</div>
          <div className="mt-1 truncate text-xs text-muted-foreground">
            {[cloud, project.context.pattern, project.context.scale].filter(Boolean).join(" • ")}
            {project.active ? " • Active design" : ""}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 pl-12 sm:justify-end sm:pl-0">
        <Badge variant="outline" className="border-border text-[11px] text-muted-foreground">
          {maturity ?? "Not reviewed"}
        </Badge>
        {score !== undefined ? (
          <div className="flex items-center gap-2">
            <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:block">
              <div
                className={cn(
                  "h-full rounded-full",
                  score >= 92
                    ? "bg-primary"
                    : score >= 82
                      ? "bg-emerald-500"
                      : score >= 68
                        ? "bg-sky-400"
                        : "bg-amber-400",
                )}
                style={{ width: `${score}%` }}
              />
            </div>
            <span className="min-w-7 text-right text-sm font-semibold text-primary">
              {score}
            </span>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">No score yet</span>
        )}
        <ArrowUpRight className="size-3.5 text-muted-foreground" />
      </div>
    </Link>
  );
}

function ScoringCard() {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <CheckCircle2 className="size-4" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">How scoring works</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Transparent by design. Reproducible by default.
          </p>
        </div>
      </div>
      <p className="mt-5 text-sm leading-7 text-muted-foreground">
        A deterministic rule engine evaluates your architecture graph against the rule set that
        matches its pattern, scale, industry, and cloud. Every category score comes from weighted
        rule outcomes — never from a language model. Explanations interpret those findings.
      </p>
      <Button asChild variant="outline" size="sm" className="mt-5">
        <Link to="/knowledge">
          Open Knowledge Hub <ArrowUpRight className="size-3.5" />
        </Link>
      </Button>
    </section>
  );
}

function MaturityCard({ reviews }: { reviews: ReviewRecord[] }) {
  const levels = MATURITY_LEVELS.map((level) => ({
    ...level,
    count: reviews.filter((review) => review.maturity === level.label).length,
  }));

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Gauge className="size-4" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">Maturity distribution</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on the latest review for each saved architecture.
          </p>
        </div>
      </div>
      {reviews.length === 0 && (
        <p className="mt-4 text-xs text-muted-foreground">
          Run a review to see your architecture maturity levels here.
        </p>
      )}
      <div className="mt-5 space-y-3">
        {levels.map((level) => {
          const width = reviews.length ? (level.count / reviews.length) * 100 : 0;
          return (
            <div key={level.label} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-[11px]">
                  <span className="truncate font-medium">{level.label}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {level.range} · {level.count}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full transition-[width]", level.color)}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
