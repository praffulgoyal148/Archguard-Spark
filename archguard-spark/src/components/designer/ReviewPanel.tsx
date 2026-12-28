import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  GripVertical,
  LayoutDashboard,
  MessageCircle,
  PiggyBank,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { AiResponseText } from "./AiResponseText";
import { ScoreRing } from "./ScoreRing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatUsd, type CostEstimate } from "@/lib/costEngine";
import {
  explainAnalysis,
  getArchitectureRoadmap,
  PILLARS,
  PILLAR_LABELS,
  type AnalysisResult,
  type ArchGraph,
  type ProjectContext,
} from "@/lib/ruleEngine";
import type { AiReviewerMessage } from "@/lib/aiReviewer";
import type { ArchitectureReviewResponse, ReviewSeverity } from "@/lib/architectureReview";
import { streamAiReviewerResponse } from "@/lib/aiChat";
import { cn } from "@/lib/utils";

const REVIEW_TAB_STORAGE_KEY = "archguard.review-panel.active-tab";
const REVIEW_TAB_IDS = ["ai", "score", "cost", "fixes", "analysis"] as const;
type ReviewTabId = (typeof REVIEW_TAB_IDS)[number];

function readReviewTab(): ReviewTabId {
  if (typeof window === "undefined") return "ai";
  try {
    const saved = window.sessionStorage.getItem(REVIEW_TAB_STORAGE_KEY);
    return REVIEW_TAB_IDS.includes(saved as ReviewTabId) ? (saved as ReviewTabId) : "ai";
  } catch {
    return "ai";
  }
}

interface Props {
  result: AnalysisResult | null;
  aiReview: ArchitectureReviewResponse | null;
  aiReviewLoading: boolean;
  aiReviewError: string | null;
  lastReviewedAt: string | null;
  ctx: ProjectContext;
  graph: ArchGraph;
  cost: CostEstimate;
  open: boolean;
  collapsed: boolean;
  width: number;
  onResize: (width: number) => void;
  nodeCount: number;
  onFocusLibrary: () => void;
  onToggle: () => void;
  onRun: () => void;
  onRetry: () => void;
  onScoreTabClick: () => void;
}

export function ReviewPanel({
  result,
  aiReview,
  aiReviewLoading,
  aiReviewError,
  lastReviewedAt,
  ctx,
  graph,
  cost,
  open,
  collapsed,
  width,
  onResize,
  nodeCount,
  onFocusLibrary,
  onToggle,
  onRun,
  onRetry,
  onScoreTabClick,
}: Props) {
  const asideRef = useRef<HTMLElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const askAiScrollRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<ReviewTabId>(readReviewTab);
  // Keep the architecture conversation visible in the AI tab so users can
  // immediately see the chat and its latest answer without reopening it.
  const [askAiOpen, setAskAiOpen] = useState(true);
  const [askAiInput, setAskAiInput] = useState("");
  const [askAiMessages, setAskAiMessages] = useState<AiReviewerMessage[]>([]);
  const [askAiThinking, setAskAiThinking] = useState(false);
  const askAiSending = useRef(false);
  const tabScroll = useRef<Record<string, number>>({});
  const [dragging, setDragging] = useState(false);
  const isEmpty = nodeCount === 0;
  const tabIndex = REVIEW_TAB_IDS.indexOf(activeTab);
  const quickQuestions = [
    "What's my score?",
    "Biggest weaknesses",
    "How can I improve?",
    "Security issues",
    "Scalability",
    "Compliance",
  ];

  useEffect(() => {
    try {
      window.sessionStorage.setItem(REVIEW_TAB_STORAGE_KEY, activeTab);
    } catch {
      // The selected tab still persists while the panel remains mounted.
    }
  }, [activeTab]);

  useEffect(() => {
    if (aiReviewLoading) {
      setActiveTab((current) => (current === "score" ? current : "ai"));
    }
  }, [aiReviewLoading]);

  const submitPrompt = async (value: string) => {
    const prompt = value.trim();
    if (!prompt || askAiSending.current) return;
    askAiSending.current = true;
    const conversation = [...askAiMessages, { role: "user" as const, text: prompt }];
    setAskAiMessages([...conversation, { role: "assistant", text: "" }]);
    setAskAiInput("");
    setAskAiThinking(true);
    let partialResponse = "";
    try {
      await streamAiReviewerResponse(conversation, ctx, result, graph, (delta) => {
        partialResponse += delta;
        setAskAiMessages((current) => {
          const lastIndex = current.length - 1;
          const lastMessage = current[lastIndex];
          if (!lastMessage || lastMessage.role !== "assistant") return current;
          return [...current.slice(0, lastIndex), { role: "assistant", text: partialResponse }];
        });
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      setAskAiMessages((current) => {
        const lastIndex = current.length - 1;
        const lastMessage = current[lastIndex];
        if (!lastMessage || lastMessage.role !== "assistant") return current;
        return [
          ...current.slice(0, lastIndex),
          {
            role: "assistant",
            text: partialResponse
              ? `${partialResponse}\n\nResponse interrupted: ${message}`
              : `I couldn't get an AI response: ${message}`,
          },
        ];
      });
    } finally {
      askAiSending.current = false;
      setAskAiThinking(false);
    }
  };

  const submitAskAi = () => void submitPrompt(askAiInput);

  useEffect(() => {
    if (!askAiOpen) return;
    requestAnimationFrame(() => {
      askAiScrollRef.current?.scrollTo({
        top: askAiScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [askAiMessages, askAiThinking, askAiOpen]);

  const startResize = useCallback(() => setDragging(true), []);

  useEffect(() => {
    if (!dragging) return;
    const move = (e: MouseEvent) => {
      const right = asideRef.current?.getBoundingClientRect().right ?? window.innerWidth;
      onResize(right - e.clientX);
    };
    const up = () => setDragging(false);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [dragging, onResize]);

  return (
    <aside
      ref={asideRef}
      aria-hidden={!open}
      style={{
        width: open ? (collapsed ? 36 : width) : 0,
        "--review-panel-width": `${width}px`,
      } as CSSProperties}
      className={cn(
        "designer-review-panel relative flex shrink-0 flex-col border-l border-border bg-surface",
        open ? "overflow-hidden" : "overflow-visible",
        dragging ? "transition-none" : "transition-[width] duration-300 ease-in-out",
        "motion-reduce:transition-none",
      )}
    >
      {!collapsed ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize review panel"
          onMouseDown={startResize}
          onDoubleClick={() => onResize(340)}
          className="group absolute inset-y-0 left-0 z-50 flex w-[4px] cursor-col-resize items-center justify-center hover:bg-neutral-200/60 dark:hover:bg-neutral-700/40"
        >
          <GripVertical className="size-2 text-neutral-400 transition-colors group-hover:text-neutral-500 group-active:text-neutral-600" />
        </div>
      ) : null}

      <button
        onClick={onToggle}
        aria-label="Expand review panel"
        className={cn(
          "absolute z-10 flex flex-col items-center gap-3 bg-transparent py-3 text-muted-foreground transition-opacity duration-200 hover:bg-accent/60 hover:text-foreground",
          !open || collapsed ? "opacity-100" : "pointer-events-none opacity-0",
          !open ? "inset-y-0 right-0 w-9" : "inset-0",
        )}
      >
        <ChevronRight className="size-4 rotate-180" />
        <span className="text-[11px] font-medium [writing-mode:vertical-rl]">Review</span>
      </button>

      <div
        style={{ width: collapsed ? 290 : "100%", minWidth: 0 }}
        className={cn(
          "flex h-full min-w-0 flex-col overflow-hidden transition-[transform,opacity] duration-300 ease-out",
          open && !collapsed ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-3 opacity-0",
          "motion-reduce:transform-none motion-reduce:transition-none",
        )}
      >
        <div className="review-panel-header flex items-center border-b border-border px-3 py-2.5">
          <button
            onClick={onToggle}
            aria-label="Close Architecture Review panel"
            title="Close Architecture Review panel"
            className="mr-1 rounded-md border border-transparent p-1 text-muted-foreground transition-colors hover:border-border hover:bg-accent hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </button>
          <span className="text-sm font-semibold">Architecture Review</span>
        </div>

        {!result ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="text-[13px] font-semibold">Review your architecture</div>
              <p className="mt-1.5 text-xs leading-relaxed text-foreground/75">
                Design your architecture, then run the deterministic rule engine to get category
                scores, strengths and violations.
              </p>
              <Button
                className="mt-3 h-8 w-full gap-1.5 text-xs"
                onClick={onRun}
                disabled={aiReviewLoading}
              >
                <Sparkles className="size-3.5" /> Review Architecture
              </Button>
            </div>
            <CostCard cost={cost} ctx={ctx} />
          </div>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(v) => {
              // save current scroll position for the previous tab
              if (scrollContainerRef.current) {
                tabScroll.current[activeTab] = scrollContainerRef.current.scrollTop;
              }
              if (!REVIEW_TAB_IDS.includes(v as ReviewTabId)) return;
              setActiveTab(v as ReviewTabId);
              // restore saved position (or scroll to top) for the new tab
              setTimeout(() => {
                if (!scrollContainerRef.current) return;
                const pos = tabScroll.current[v] ?? 0;
                scrollContainerRef.current.scrollTop = pos;
              }, 0);
            }}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <TabsList className="review-panel-tabs relative m-2.5 grid grid-cols-5">
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-1 rounded-md bg-background shadow transition-[left,width] duration-200 ease-out motion-reduce:transition-none" style={{ left: `calc(${Math.max(tabIndex, 0) * 20}% + 0.25rem)`, width: "calc(20% - 0.5rem)" }} />
              <TabsTrigger value="ai" className="relative z-10 text-[11px] data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none">
                AI
              </TabsTrigger>
              <TabsTrigger value="score" onClick={onScoreTabClick} className="relative z-10 text-[11px] data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                Score
              </TabsTrigger>
              <TabsTrigger value="cost" className="relative z-10 text-[11px] data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                Cost
              </TabsTrigger>
              <TabsTrigger value="fixes" className="relative z-10 text-[11px] data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                Fixes
              </TabsTrigger>
              <TabsTrigger value="analysis" className="relative z-10 text-[11px] data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                Analysis
              </TabsTrigger>
            </TabsList>

            <div ref={scrollContainerRef} className="review-panel-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4">
              <TabsContent value="analysis" className="tab-panel-content mt-0 space-y-4">
                {isEmpty ? (
                  <EmptyArchitecture onFocusLibrary={onFocusLibrary} />
                ) : (
                  <>
                    <Group title={`Detected strengths (${result.strengths.length})`}>
                      {result.strengths.map((r) => (
                        <li
                          key={r.rule.id}
                          className="review-strength-item flex gap-2 text-[13px] leading-relaxed text-foreground/80"
                        >
                          <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />
                          <span>{r.rule.strength}</span>
                        </li>
                      ))}
                      {result.strengths.length === 0 ? (
                        <Empty text="No rules satisfied yet." />
                      ) : null}
                    </Group>

                    <Group title={`Issues (${result.issues.length})`}>
                      {result.issues.map((r) => (
                        <li
                          key={r.rule.id}
                          className="rounded-lg border border-border bg-card p-2.5"
                        >
                          <div className="flex gap-2">
                            <AlertTriangle
                              className={`mt-0.5 size-3.5 shrink-0 ${r.rule.severity === "critical" ? "text-destructive" : "text-warning"
                                }`}
                            />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium leading-snug">
                                {r.rule.issue}
                              </div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className="h-4 border-border px-1 text-[9px] uppercase"
                                >
                                  {r.rule.category}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className="h-4 border-border px-1 text-[9px] uppercase"
                                >
                                  {r.rule.severity}
                                </Badge>
                              </div>
                              {r.rule.learn ? (
                                <Link
                                  to="/knowledge"
                                  search={{ article: r.rule.learn }}
                                  className="mt-2 inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                                >
                                  <BookOpen className="size-3" /> Learn:{" "}
                                  {r.rule.learn.replace(/-/g, " ")}
                                </Link>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      ))}
                      {result.issues.length === 0 ? <Empty text="No violations detected." /> : null}
                    </Group>

                    <CostCard cost={cost} ctx={ctx} />
                  </>
                )}
              </TabsContent>

              <TabsContent value="score" className="tab-panel-content mt-0">
                {isEmpty ? <EmptyArchitecture onFocusLibrary={onFocusLibrary} /> : null}
                <div className="flex flex-col items-center py-3">
                  {isEmpty ? (
                    <div className="text-4xl font-semibold text-foreground/40">—</div>
                  ) : (
                    <ScoreRing value={result.score.total} />
                  )}
                  <div className="mt-2 text-xs font-medium uppercase tracking-wider text-foreground/70">
                    Overall Architecture Score
                  </div>
                  {isEmpty ? null : (
                    <Badge className="mt-2" variant="outline">
                      {result.maturity}
                    </Badge>
                  )}
                  {isEmpty ? null : (
                    <Badge className="mt-2" variant="outline">
                      {result.score.source === "rules"
                        ? "Rules"
                        : result.score.source === "gemini"
                          ? "Gemini"
                          : "Rules + Gemini"}
                    </Badge>
                  )}
                </div>
                {result.unmappedServices.length > 0 ? (
                  <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                    Unmapped services use deterministic category defaults. Gemini may refine
                    scores by at most 10 points; hard-fail rules always take precedence.
                  </p>
                ) : result.scoreFallbackNeeded ? (
                  <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                    Some rule categories are inconclusive and use deterministic defaults;
                    fallback scoring is limited to a 10-point adjustment.
                  </p>
                ) : null}
                <div className="mt-3 space-y-2.5">
                  {PILLARS.map((pillar) => (
                    <div key={pillar}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
                        <span className="min-w-0 truncate font-medium text-foreground/85">
                          {PILLAR_LABELS[pillar]}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="text-[9px] uppercase text-muted-foreground"
                            title={`Scoring source: ${result.score.pillarSources[pillar]}`}
                          >
                            {result.score.pillarSources[pillar]}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {result.score.pillars[pillar]}/100
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="score-bar-fill h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${result.score.pillars[pillar]}%`,
                            backgroundColor:
                              result.score.pillars[pillar] >= 85
                                ? "var(--success)"
                                : result.score.pillars[pillar] >= 60
                                  ? "var(--primary)"
                                  : "var(--warning)",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {result.nodeCount === 0 ? (
                  <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                    Insufficient architecture information to evaluate these categories. Add
                    components to the canvas and re-run the review.
                  </p>
                ) : null}
                <div className="mt-4">
                  <CostCard cost={cost} ctx={ctx} />
                </div>
              </TabsContent>

              <TabsContent value="cost" className="tab-panel-content mt-0 space-y-3">
                <CostCard cost={cost} ctx={ctx} defaultOpen />
              </TabsContent>

              <TabsContent value="fixes" className="tab-panel-content mt-0 space-y-2">
                {isEmpty ? <EmptyArchitecture onFocusLibrary={onFocusLibrary} /> : null}
                {result.issues.map((r, i) => (
                  <div key={r.rule.id} className="rounded-lg border border-border bg-card p-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Recommendation {i + 1}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-foreground/80">
                      {r.rule.recommendation}
                    </p>
                  </div>
                ))}
                {!isEmpty && result.issues.length === 0 ? (
                  <Empty text="Nothing to improve for this context." />
                ) : null}
              </TabsContent>

              <TabsContent value="ai" className="tab-panel-content mt-0 space-y-3">
                <div className="overflow-hidden rounded-xl border border-slate-300/80 bg-background shadow-sm dark:border-white/15">
                  <div className="reviewer-header flex items-start justify-between gap-2 border-b border-indigo-200/80 bg-indigo-100/70 px-3 py-2 dark:border-indigo-900/60 dark:bg-indigo-950/35">
                    <div className="flex min-w-0 items-center gap-2">
                      <img src="/Ask_AI_logo.png" alt="" className="size-9 shrink-0 rounded-lg object-contain" />
                      <div className="min-w-0">
                        <div className="reviewer-title text-[13px] font-semibold tracking-tight">AI Architecture Reviewer</div>
                        <div className="reviewer-sub text-[10px] text-indigo-900 dark:text-indigo-100">
                          Architecture-aware assistant
                        </div>
                        {lastReviewedAt ? (
                          <div className="text-[9px] text-muted-foreground">
                            Last reviewed: {new Date(lastReviewedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="reviewer-actions ml-auto flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className="reviewer-refresh"
                        onClick={onRun}
                        disabled={aiReviewLoading}
                        aria-label="Refresh AI review"
                        title="Refresh AI review"
                      >
                        <RefreshCw className={cn("size-[18px]", aiReviewLoading && "reviewer-refresh-icon--spinning")} />
                      </button>
                      <button
                        type="button"
                        onClick={onToggle}
                        aria-label="Close Architecture Review panel"
                        title="Close Architecture Review panel"
                        className="reviewer-close rounded-full p-1 text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 p-3">
                    <AiReviewSections
                      review={aiReview}
                      loading={aiReviewLoading}
                      error={aiReviewError}
                      onRetry={onRetry}
                    />

                    <section>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Try asking</div>
                      <div className="flex flex-wrap gap-1.5">
                        {quickQuestions.map((question) => (
                          <button
                            key={question}
                            type="button"
                            disabled={askAiThinking}
                            onClick={() => {
                              setAskAiOpen(true);
                              void submitPrompt(question);
                            }}
                            className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[10px] text-foreground/75 transition-colors hover:border-primary/40 hover:bg-primary/10"
                          >
                            {question}
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                </div>
                {askAiOpen ? (
                  <div className="rounded-xl border border-sky-200/80 bg-sky-50/45 p-2.5 shadow-sm dark:border-sky-900/60 dark:bg-sky-950/20">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                        <MessageCircle className="size-3.5" /> Ask about this architecture
                      </div>
                      <span className="rounded-full border border-primary/15 bg-background/70 px-2 py-0.5 text-[9px] text-muted-foreground">AI reviewer</span>
                    </div>
                    <div ref={askAiScrollRef} className="max-h-80 space-y-2.5 overflow-y-auto px-0.5 py-0.5">
                      {askAiMessages.length === 0 ? (
                        <>
                          <div className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-tr-md bg-sky-200 px-3 py-2 text-[11px] leading-relaxed text-sky-950 dark:bg-sky-900/60 dark:text-sky-50">
                            Hi
                          </div>
                          <div className="mr-5 w-fit max-w-[90%] break-words rounded-2xl rounded-tl-md border border-border/70 bg-background/90 px-3 py-2 text-[11px] leading-relaxed text-foreground/80 shadow-sm">
                            <div className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary/80">AI reviewer</div>
                            Hey! I’m ready to help analyze your architecture. Ask me about the score, weaknesses, security, scalability, or improvements.
                          </div>
                        </>
                      ) : null}
                      {askAiMessages.map((message, index) => (
                        <div
                          key={`${message.role}-${index}`}
                          className={cn(
                            "w-fit max-w-[90%] break-words rounded-2xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line shadow-sm",
                            message.role === "user"
                              ? "ml-auto rounded-tr-md bg-sky-200 text-sky-950 dark:bg-sky-900/60 dark:text-sky-50"
                              : "mr-auto rounded-tl-md border border-border/70 bg-background/90 text-foreground/80",
                          )}
                        >
                          {message.role === "assistant" ? (
                            <div className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide opacity-70">AI reviewer</div>
                          ) : null}
                          {message.role === "assistant" ? (
                            <AiResponseText text={message.text} links={message.richAnswer?.links} />
                          ) : (
                            message.text
                          )}
                        </div>
                      ))}
                      {askAiThinking ? (
                        <div className="mr-auto flex w-fit items-center gap-1 rounded-2xl rounded-tl-md border border-border/70 bg-background/90 px-3 py-2 text-[11px] text-muted-foreground shadow-sm" aria-label="AI reviewer is typing">
                          <span className="size-1 animate-bounce rounded-full bg-primary/55 [animation-delay:-0.2s]" />
                          <span className="size-1 animate-bounce rounded-full bg-primary/55 [animation-delay:-0.1s]" />
                          <span className="size-1 animate-bounce rounded-full bg-primary/55" />
                        </div>
                      ) : null}
                    </div>
                    <form
                      className="mt-2.5 flex items-center gap-1.5 rounded-full border border-border/80 bg-background/85 p-1 pl-3 shadow-sm"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitAskAi();
                      }}
                    >
                      <input
                        value={askAiInput}
                        onChange={(event) => setAskAiInput(event.target.value)}
                        placeholder="Ask about your architecture..."
                        aria-label="Ask AI about your architecture"
                        className="min-w-0 flex-1 bg-transparent py-1 text-[11px] text-foreground outline-none placeholder:text-muted-foreground"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        className="ai-send-button size-7 shrink-0 rounded-full p-0"
                        aria-label="Send message"
                        title="Send message"
                        disabled={!askAiInput.trim() || askAiThinking}
                      >
                        <Send className="size-3.5" />
                      </Button>
                    </form>
                  </div>
                ) : null}
                <div className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                    <Sparkles className="size-3.5" /> Architecture roadmap
                  </div>
                  <ol className="mt-2 space-y-2.5">
                    {getArchitectureRoadmap(result, ctx).map((step, index) => (
                      <li key={step} className="flex items-start gap-2 text-[12px] leading-relaxed text-foreground/80">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[10px] font-semibold text-primary">{index + 1}</span>
                        <span><span className="font-semibold text-foreground">Step {index + 1}.</span> {step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="rounded-lg border border-dashed border-border p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <Sparkles className="size-3.5" /> Canvas snapshot
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                    I used the services, connections, workload targets, and review findings from
                    this canvas to form the recommendation above.
                  </p>
                </div>
              </TabsContent>
            </div>

            <div className="review-panel-footer border-t border-border p-2.5">
              <Button size="sm" className="w-full" onClick={onRun} disabled={aiReviewLoading}>
                Re-run review
              </Button>
            </div>
          </Tabs>
        )}
      </div>
    </aside>
  );
}

const reviewSeverityStyles: Record<ReviewSeverity, string> = {
  critical:
    "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  high: "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300",
  medium:
    "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  low: "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300",
};

function AiReviewSections({
  review,
  loading,
  error,
  onRetry,
}: {
  review: ArchitectureReviewResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3" aria-busy={loading}>
      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-2.5"
        >
          <p className="text-[11px] leading-relaxed text-foreground/80">{error}</p>
          <Button
            size="sm"
            variant="outline"
            className="h-7 shrink-0 px-2 text-[11px]"
            onClick={onRetry}
            disabled={loading}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? (
        <>
          <ReviewSectionSkeleton title="Strengths" rows={2} />
          <ReviewSectionSkeleton title="Issues" rows={2} />
          <ReviewSectionSkeleton title="Fixes" rows={2} />
        </>
      ) : review ? (
        <>
          <section className="rounded-lg border border-border bg-card p-3">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Strengths ({review.strengths.length})
            </h3>
            {review.strengths.length ? (
              <ul className="space-y-2">
                {review.strengths.map((strength, index) => (
                  <li
                    key={`${index}-${strength}`}
                    className="flex gap-2 text-[12px] leading-relaxed text-foreground/80"
                  >
                    <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No strengths were identified from the supplied architecture.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-border bg-card p-3">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Issues ({review.issues.length})
            </h3>
            {review.issues.length ? (
              <ul className="space-y-2">
                {review.issues.map((issue, index) => (
                  <li
                    key={`${index}-${issue.title}`}
                    className="rounded-md border border-border/70 p-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] font-medium leading-snug">{issue.title}</p>
                      <Badge
                        variant="outline"
                        className={`h-4 shrink-0 px-1 text-[9px] uppercase ${reviewSeverityStyles[issue.severity]}`}
                      >
                        {issue.severity}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-foreground/75">
                      {issue.description}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No issues were identified from the supplied architecture.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-border bg-card p-3">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Fixes ({review.fixes.length})
            </h3>
            {review.fixes.length ? (
              <ul className="space-y-2">
                {review.fixes.map((fix, index) => (
                  <li
                    key={`${index}-${fix.issue}`}
                    className="rounded-md border border-border/70 p-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] font-medium leading-snug">{fix.issue}</p>
                      <Badge
                        variant="outline"
                        className={`h-4 shrink-0 px-1 text-[9px] uppercase ${reviewSeverityStyles[fix.priority]}`}
                      >
                        {fix.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-foreground/75">
                      {fix.recommendation}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No fixes were returned for this architecture.
              </p>
            )}
          </section>
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-3">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-primary">
            <Bot className="size-3.5" /> AI architecture review
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Run Review Architecture to generate strengths, issues, and actionable fixes.
          </p>
        </div>
      )}
    </div>
  );
}

function ReviewSectionSkeleton({ title, rows }: { title: string; rows: number }) {
  return (
    <section
      className="rounded-lg border border-border bg-card p-3"
      aria-label={`Loading ${title.toLowerCase()}`}
    >
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="space-y-2" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="space-y-1.5 rounded-md border border-border/60 p-2">
            <div className="h-2.5 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-2 w-full animate-pulse rounded bg-muted/70" />
          </div>
        ))}
      </div>
    </section>
  );
}

function CostCard({
  cost,
  ctx,
  defaultOpen = false,
}: {
  cost: CostEstimate;
  ctx: ProjectContext;
  defaultOpen?: boolean;
}) {
  const [showBreakdown, setShowBreakdown] = useState(defaultOpen);
  const [showAssumptions, setShowAssumptions] = useState(false);

  if (!cost.available) {
    return (
      <div className="rounded-xl border border-border bg-card p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/70">
          Estimated Monthly Cost
        </div>
        <div className="mt-1 text-[21px] font-semibold tabular-nums">$0 / month</div>
        <p className="mt-1 text-xs leading-relaxed text-foreground/70">
          Add cloud services to calculate your estimated infrastructure cost.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground/70">
        Estimated Monthly Cost
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-[21px] font-semibold leading-none tabular-nums transition-all">
          {formatUsd(cost.total)}
        </span>
        <span className="text-xs text-foreground/70">/ month</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-success">
        ↓ {cost.deltaPercent}%
        <span className="text-foreground/70">
          vs an unoptimized {ctx.cloud.toUpperCase()} baseline
        </span>
      </div>

      <button
        onClick={() => setShowBreakdown((v) => !v)}
        className="mt-2.5 flex w-full items-center justify-between rounded-md border border-border px-2 py-2 text-xs font-medium transition-colors hover:bg-accent"
      >
        View Cost Breakdown
        <ChevronDown
          className={cn("size-3.5 transition-transform", showBreakdown && "rotate-180")}
        />
      </button>

      {showBreakdown ? (
        <div className="mt-2 space-y-1 border-t border-border pt-2">
          {cost.lines.map((l) => (
            <div key={l.label} className="flex items-center justify-between py-0.5 text-xs">
              <span className="truncate font-medium text-foreground/85">{l.label}</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatUsd(l.amount)}
              </span>
            </div>
          ))}
          <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5 text-xs font-semibold">
            <span>Estimated Total</span>
            <span className="tabular-nums">{formatUsd(cost.total)}</span>
          </div>
        </div>
      ) : null}

      <button
        onClick={() => setShowAssumptions((v) => !v)}
        className="mt-2 flex w-full items-center justify-between rounded-md border border-border px-2 py-2 text-xs font-medium transition-colors hover:bg-accent"
      >
        View Assumptions
        <ChevronDown
          className={cn("size-3.5 transition-transform", showAssumptions && "rotate-180")}
        />
      </button>
      {showAssumptions ? (
        <div className="mt-2 space-y-1 border-t border-border pt-2">
          {cost.assumptions.map((a) => (
            <div key={a.label} className="flex items-center justify-between py-0.5 text-xs">
              <span className="font-medium text-foreground/85">{a.label}</span>
              <span className="font-medium text-foreground">{a.value}</span>
            </div>
          ))}
        </div>
      ) : null}

      {cost.recommendations.length ? (
        <div className="mt-3 space-y-2 border-t border-border pt-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground/70">
            <PiggyBank className="size-3.5" /> Cost Optimization
          </div>
          {cost.recommendations.map((r) => (
            <div key={r.title} className="rounded-lg border border-border p-2">
              <div className="flex gap-1.5 text-xs font-semibold">
                <AlertTriangle className="mt-0.5 size-3 shrink-0 text-warning" />
                {r.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-foreground/75">{r.detail}</p>
              <div className="mt-1 text-xs font-medium text-success">
                Potential savings ~{formatUsd(r.savings)}/month
              </div>
            </div>
          ))}
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-3 text-center">
            <div>
              <div className="text-[13px] font-semibold text-foreground">Current</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground/80">
                {formatUsd(cost.total)}
              </div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-foreground">Optimized</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground/80">
                {formatUsd(cost.optimized)}
              </div>
            </div>
            <div>
              <div className="text-[13px] font-semibold text-foreground">Savings</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-success">
                {formatUsd(cost.savings)}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <p className="mt-2 text-[11px] leading-relaxed text-foreground/60">
        Estimate only — real bills vary with region, usage, discounts, committed capacity, data
        transfer and taxes.
      </p>
    </div>
  );
}

function EmptyArchitecture({ onFocusLibrary }: { onFocusLibrary: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/25">
        <LayoutDashboard className="size-5" />
      </div>
      <div className="mt-3 text-sm font-semibold">No Architecture to Analyze</div>
      <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-foreground/70">
        Your canvas is empty. Add components to start the security, scalability and performance
        analysis.
      </p>
      <Button size="sm" className="mt-4" onClick={onFocusLibrary}>
        Start Designing
      </Button>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className={cn(
        "review-group-title mb-2 text-[11px] font-semibold uppercase tracking-wider text-foreground/70",
        title.startsWith("Detected strengths") && "review-strengths-title",
      )}>
        {title}
      </div>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="text-[13px] text-foreground/65">{text}</li>;
}
