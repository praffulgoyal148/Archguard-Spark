import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, Boxes, Cloud, FolderKanban, Plus, ShieldCheck, Trash2, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { PAGE_META } from "@/lib/pageMeta";
import { useAuth } from "@/hooks/useAuth";
import { API_URL } from "@/lib/api";
import { deleteAllProjectRecords, deleteProjectRecord, loadArchive, loadContext, loadGraph, type ArchivedProject } from "@/lib/session";
import { toast } from "sonner";

const meta = PAGE_META["projects"]!;

interface ProjectCardData {
  id: string;
  name: string;
  cloud: string;
  pattern: string;
  scale: string;
  score: number;
  level: string;
  color: "orange" | "sky" | "blue";
  active?: boolean;
}

const scoreFor = (context: ArchivedProject["context"], graph?: ArchivedProject["graph"]): number => {
  const componentCount = graph?.nodes?.length ?? 0;
  const edgeCount = graph?.edges?.length ?? 0;
  let score = 45 + Math.min(componentCount * 3, 30) + Math.min(edgeCount * 2, 20);
  if (context.availability === "99.99%") score += 5;
  if (context.consistency === "Strong") score += 3;
  return Math.min(100, score);
};

const projectCard = (
  id: string,
  context: ArchivedProject["context"],
  graph: ArchivedProject["graph"],
  archivedAt: string,
  active = false,
): ProjectCardData => {
  const score = scoreFor(context, graph);
  const level = score >= 82 ? "Enterprise Ready" : score >= 68 ? "Production Ready" : "Startup Ready";
  const cloud = context.cloud === "gcp" ? "GCP" : context.cloud === "azure" ? "Azure" : "AWS";
  return {
    id,
    name: context.name || "Untitled architecture",
    cloud,
    pattern: context.pattern || "Custom",
    scale: context.scale || "Not specified",
    score,
    level,
    color: cloud === "GCP" ? "blue" : cloud === "Azure" ? "sky" : "orange",
    active,
  };
};

export const Route = createFileRoute("/projects")({
  head: () => ({ meta: [{ title: meta.title }, { name: "description", content: meta.description }, { property: "og:title", content: meta.title }, { property: "og:description", content: meta.description }] }),
  component: Page,
});

function Page() {
  const [projects, setProjects] = useState<ProjectCardData[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ProjectCardData | "all" | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    const readLocalProjects = () => {
      const context = loadContext();
      const graph = loadGraph();
      const items: ProjectCardData[] = [];
      if (context) items.push(projectCard("active", context, graph ?? { nodes: [], edges: [] }, "", true));
      for (const archived of loadArchive()) {
        items.push(projectCard(archived.id, archived.context, archived.graph, archived.archivedAt));
      }
      return items;
    };

    setProjects(readLocalProjects());
    if (!user) return;

    let cancelled = false;
    void Promise.all([
      fetch(`${API_URL}/api/project`, { credentials: "include" }),
      fetch(`${API_URL}/api/projects`, { credentials: "include" }),
    ]).then(async ([activeResponse, archiveResponse]) => {
      if (!activeResponse.ok || !archiveResponse.ok) return;
      const [activeData, archiveData] = await Promise.all([
        activeResponse.json() as Promise<{ project?: { context?: ArchivedProject["context"]; graph?: ArchivedProject["graph"] } | null }>,
        archiveResponse.json() as Promise<{ projects?: ArchivedProject[] }>,
      ]);
      const items: ProjectCardData[] = [];
      if (activeData.project?.context) {
        items.push(projectCard("active", activeData.project.context, activeData.project.graph ?? { nodes: [], edges: [] }, "", true));
      }
      for (const archived of archiveData.projects ?? []) {
        items.push(projectCard(archived.id, archived.context, archived.graph, archived.archivedAt));
      }
      if (!cancelled) setProjects(items);
    }).catch(() => {
      // Keep the account-scoped browser copy if the API is offline.
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const average = projects.length
    ? Math.round(projects.reduce((total, project) => total + project.score, 0) / projects.length)
    : 0;
  return <AppShell><PageHeader title={meta.heading} subtitle={meta.subtitle} actions={<Button asChild size="sm"><Link to="/designer"><Plus className="size-3.5" /> New architecture</Link></Button>} /><div className="flex-1 overflow-y-auto bg-muted/20 p-4 sm:p-6"><div className="mx-auto max-w-6xl space-y-5"><PortfolioSummary average={average} projectCount={projects.length} /><div className="flex items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">Architecture portfolio</p><h2 className="mt-1 text-lg font-semibold tracking-tight">Your reviewed systems</h2></div><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{projects.length} projects</span>{projects.length > 0 && <Button variant="outline" size="sm" onClick={() => setDeleteTarget("all")}><Trash2 className="size-3.5" /> Delete all</Button>}</div></div>{projects.length ? <div className="grid gap-4 md:grid-cols-2">{projects.map((project) => <ProjectCard key={project.id} project={project} onDelete={() => setDeleteTarget(project)} />)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center"><FolderKanban className="mx-auto size-8 text-muted-foreground" /><h3 className="mt-3 text-sm font-semibold">No projects yet</h3><p className="mt-1 text-xs text-muted-foreground">Start designing an architecture. It will appear here automatically.</p><Button asChild size="sm" className="mt-5"><Link to="/designer"><Plus className="size-3.5" /> Create your first project</Link></Button></div>}</div></div>
    <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{deleteTarget === "all" ? "Delete all projects?" : `Delete ${deleteTarget && deleteTarget !== "all" ? deleteTarget.name : "this project"}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {deleteTarget === "all"
              ? "This permanently deletes every saved project, including your active design. Review history is not affected."
              : "This permanently deletes the selected saved project. This action cannot be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={() => {
              const target = deleteTarget;
              setDeleteTarget(null);
              void (async () => {
                try {
                  if (target === "all") {
                    await deleteAllProjectRecords();
                    setProjects([]);
                  } else if (target) {
                    await deleteProjectRecord(target.id);
                    setProjects((current) => current.filter((project) => project.id !== target.id));
                  }
                  toast.success("Project deleted.");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not delete project.");
                }
              })();
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </AppShell>;
}

function PortfolioSummary({ average, projectCount }: { average: number; projectCount: number }) {
  return <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-sm sm:p-7"><div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" /><div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center"><div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary"><FolderKanban className="size-3.5" /> Portfolio overview</div><h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Every architecture, one clear signal.</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Review the latest deterministic score, maturity level, and cloud context for every system you own.</p><Button asChild variant="outline" size="sm" className="mt-5"><Link to="/designer">Design a new architecture <ArrowUpRight className="size-3.5" /></Link></Button></div><div className="grid grid-cols-2 gap-2 sm:w-64"><SummaryMetric icon={Boxes} label="Active" value={String(projectCount)} /><SummaryMetric icon={TrendingUp} label="Average score" value={String(average)} /><SummaryMetric icon={ShieldCheck} label="Enterprise ready" value={String(projectCount)} /><SummaryMetric icon={Cloud} label="Clouds covered" value="3" /></div></div></section>;
}

function SummaryMetric({ icon: Icon, label, value }: { icon: typeof Boxes; label: string; value: string }) {
  return <div className="rounded-xl border border-border bg-background/60 p-3 backdrop-blur"><div className="flex items-center gap-2"><Icon className="size-5 shrink-0 text-primary" /><div className="text-xl font-semibold tracking-tight">{value}</div></div><div className="mt-1 text-[10px] text-muted-foreground">{label}</div></div>;
}

function ProjectCard({ project, onDelete }: { project: ProjectCardData; onDelete: () => void }) {
  const scoreColor = project.score >= 82 ? "text-emerald-600 dark:text-emerald-400" : project.score >= 68 ? "text-sky-600 dark:text-sky-400" : "text-amber-600 dark:text-amber-400";
  const barColor = project.score >= 82 ? "bg-emerald-500" : project.score >= 68 ? "bg-sky-500" : "bg-amber-500";
  const cloudColor = project.color === "sky" ? "bg-sky-500/10 text-sky-600 dark:text-sky-300" : project.color === "blue" ? "bg-blue-500/10 text-blue-600 dark:text-blue-300" : "bg-orange-500/10 text-orange-600 dark:text-orange-300";
  return <article className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"><div className="flex items-start justify-between gap-4"><div className="flex min-w-0 items-center gap-3"><div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl text-[10px] font-bold", cloudColor)}>{project.cloud}</div><div className="min-w-0"><h3 className="truncate text-sm font-semibold tracking-tight">{project.name}</h3><div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><span>{project.pattern}</span><span className="text-border">•</span><span>{project.scale}</span></div></div></div><Button variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground hover:text-destructive" aria-label={`Delete ${project.name}`} onClick={onDelete}><Trash2 className="size-4" /></Button></div><div className="mt-6 flex items-end justify-between gap-4"><div><div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Last rule-engine score</div><div className={cn("mt-1 text-3xl font-semibold tracking-tight", scoreColor)}>{project.score}<span className="text-base text-muted-foreground"> / 100</span></div></div><span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{project.level}</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${project.score}%` }} /></div><div className="mt-4 flex items-center justify-between"><span className="text-[11px] text-muted-foreground">{project.active ? "Active design" : "Saved project"}</span><Button asChild variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-primary"><Link to="/designer">Open designer <ArrowUpRight className="size-3" /></Link></Button></div></article>;
}
