import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Activity, ArrowUpRight, CheckCircle2, Clock3, GitCompareArrows, History as HistoryIcon, ShieldCheck, Trash2, TrendingUp } from "lucide-react";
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
import { deleteAllReviewRecords, deleteReviewRecord, loadReviews, type ReviewRecord } from "@/lib/session";
import { toast } from "sonner";
import { API_URL } from "@/lib/api";

const meta = PAGE_META["history"]!;

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: meta.title },
      { name: "description", content: meta.description },
    ],
  }),
  component: Page,
});

function relativeTime(value: string) {
  const elapsed = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(elapsed / 60000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function Page() {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<string | "all" | null>(null);
  const reviewMutationStarted = useRef(false);

  useEffect(() => {
    const local = loadReviews();
    setReviews(local);

    void fetch(`${API_URL}/api/reviews`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json() as { reviews?: ReviewRecord[] };
        if (!reviewMutationStarted.current) setReviews(data.reviews ?? []);
      })
      .catch(() => {});
  }, []);

  const latestMovement = reviews.length
    ? reviews.reduce((sum, review) => sum + review.delta, 0)
    : 0;

  return (
    <AppShell>
      <PageHeader title={meta.heading} subtitle={meta.subtitle} actions={
        <Button asChild variant="outline" size="sm">
          <Link to="/designer">Run new review <ArrowUpRight className="size-3.5" /></Link>
        </Button>
      } />
      <div className="flex-1 overflow-y-auto bg-muted/20 p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          <HistoryHero />
          <div className="grid gap-3 sm:grid-cols-3">
            <Summary label="Reviews tracked" value={String(reviews.length)} detail="For this account" icon={HistoryIcon} />
            <Summary label="Latest score movement" value={`${latestMovement >= 0 ? "+" : ""}${latestMovement}`} detail="Across recorded reviews" icon={TrendingUp} />
            <Summary label="Reproducibility" value="100%" detail="Same graph, same score" icon={CheckCircle2} />
          </div>
          <Timeline
            reviews={reviews}
            onDelete={(id) => setDeleteTarget(id)}
            onDeleteAll={() => setDeleteTarget("all")}
          />
          <DeterministicNote />
        </div>
      </div>
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteTarget === "all" ? "Delete all review history?" : "Delete this review?"}</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. It removes the selected review data from your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                const target = deleteTarget;
                setDeleteTarget(null);
                reviewMutationStarted.current = true;
                void (async () => {
                  try {
                    if (target === "all") {
                      await deleteAllReviewRecords();
                      setReviews([]);
                    } else if (target) {
                      await deleteReviewRecord(target);
                      setReviews((current) => current.filter((review) => review.id !== target));
                    }
                    toast.success("Review history deleted.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not delete review history.");
                  }
                })();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function HistoryHero() {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-sm sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <Activity className="size-3.5" /> Audit trail
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Every design decision leaves a trace.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Reviews are recorded only for your account when you run an architecture review.
          </p>
        </div>
      </div>
    </section>
  );
}

function Summary({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof HistoryIcon }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">{label}</span><Icon className="size-4 text-primary" /></div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{detail}</div>
    </div>
  );
}

function Timeline({
  reviews,
  onDelete,
  onDeleteAll,
}: {
  reviews: ReviewRecord[];
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <GitCompareArrows className="size-3.5 text-primary" /> Version timeline
          </div>
          <h2 className="mt-1 text-base font-semibold">Recent review changes</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline">Latest first</span>
          {reviews.length > 0 && (
            <Button variant="outline" size="sm" onClick={onDeleteAll} aria-label="Delete all review history">
              <Trash2 className="size-3.5" /> Clear history
            </Button>
          )}
        </div>
      </div>
      {reviews.length === 0 ? (
        <div className="p-10 text-center">
          <ShieldCheck className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-3 text-sm font-semibold">No review history yet</h3>
          <p className="mt-1 text-xs text-muted-foreground">Run your first review in the architecture designer.</p>
          <Button asChild size="sm" className="mt-5">
            <Link to="/designer">Open designer</Link>
          </Button>
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          {reviews.map((review, index) => (
            <ReviewRow key={review.id} review={review} last={index === reviews.length - 1} onDelete={onDelete} />
          ))}
        </div>
      )}
    </section>
  );
}

function ReviewRow({ review, last, onDelete }: { review: ReviewRecord; last: boolean; onDelete: (id: string) => void }) {
  return (
    <div className="relative flex gap-4 pb-5 last:pb-0">
      <div className="relative flex shrink-0 flex-col items-center">
        <div className="z-10 flex size-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <GitCompareArrows className="size-4" />
        </div>
        {!last && <div className="absolute top-9 h-full w-px bg-border" />}
      </div>
      <div className="min-w-0 flex-1 rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{review.projectName}</h3>
              <span className="rounded-md bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">v{review.version}</span>
            </div>
            <p className="mt-1.5 text-sm text-foreground/80">{review.change}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="text-right">
              <div className={cn("text-lg font-semibold", review.delta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive")}>
                {review.delta >= 0 ? "+" : ""}{review.delta}
              </div>
              <div className="text-[10px] text-muted-foreground">score delta</div>
            </div>
            <div className="h-8 w-px bg-border" />
            <div className="text-right">
              <div className="text-sm font-semibold text-primary">{review.score} / 100</div>
              <div className="text-[10px] text-muted-foreground">{review.maturity}</div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={`Delete review ${review.projectName} version ${review.version}`}
              onClick={() => onDelete(review.id)}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1"><Clock3 className="size-3" /> {relativeTime(review.reviewedAt)}</span>
        </div>
      </div>
    </div>
  );
}

function DeterministicNote() {
  return (
    <section className="flex gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <CheckCircle2 className="size-4" />
      </div>
      <div>
        <h2 className="text-sm font-semibold">Why this history is trustworthy</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Reviews are calculated from your architecture graph using the deterministic rule engine.
        </p>
      </div>
    </section>
  );
}
