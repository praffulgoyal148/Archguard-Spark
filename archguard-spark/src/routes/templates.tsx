import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Activity, ArrowRight, Boxes, Cloud, Layers3, LoaderCircle, Play, ShieldCheck, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { findService, type CloudId } from "@/lib/catalog";
import { PAGE_META } from "@/lib/pageMeta";
import type { ConnectionType } from "@/lib/connectionSemantics";
import { clearSession, loadContext, saveProject, type StoredGraph } from "@/lib/session";
import type { ProjectContext } from "@/lib/ruleEngine";

const meta = PAGE_META["templates"]!;

export const Route = createFileRoute("/templates")({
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

type StarterNode = { serviceId: string; x: number; y: number };
type StarterEdge = { source: string; target: string; connectionType: ConnectionType };
type StarterTemplate = {
  id: string;
  name: string;
  description: string;
  cloud: CloudId;
  pattern: string;
  industry: string;
  scale: string;
  priority: string;
  traffic: string;
  availability: string;
  consistency: string;
  latency: string;
  services: StarterNode[];
  connections: StarterEdge[];
  icon: typeof Layers3;
  highlights: string[];
};

const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "three-tier-web",
    name: "Three-Tier Web Application",
    description: "A clear entry, application, and data path for a web product. Start with a load balancer, containerized services, relational data, and object storage.",
    cloud: "aws",
    pattern: "Layered (N-Tier)",
    industry: "E-Commerce",
    scale: "100K Users",
    priority: "Availability",
    traffic: "10K RPS",
    availability: "99.99%",
    consistency: "Strong",
    latency: "<100ms",
    icon: Layers3,
    highlights: ["Public entry point", "Container application tier", "Relational database and object storage"],
    services: [
      { serviceId: "alb", x: 40, y: 180 },
      { serviceId: "ecs", x: 300, y: 180 },
      { serviceId: "rds", x: 580, y: 80 },
      { serviceId: "s3", x: 580, y: 280 },
    ],
    connections: [
      { source: "alb", target: "ecs", connectionType: "HTTPS" },
      { source: "ecs", target: "rds", connectionType: "SQL / Database Connection" },
      { source: "ecs", target: "s3", connectionType: "Data Flow" },
    ],
  },
  {
    id: "event-driven-microservices",
    name: "Event-Driven Microservices",
    description: "A request path that hands long-running work to messaging services, with a separate notification channel and NoSQL store.",
    cloud: "aws",
    pattern: "Event-Driven",
    industry: "Enterprise SaaS",
    scale: "1M+ Users",
    priority: "Scalability",
    traffic: "100K RPS",
    availability: "99.99%",
    consistency: "Eventual",
    latency: "<100ms",
    icon: Zap,
    highlights: ["API entry point", "Queue-based work decoupling", "Independent events and data store"],
    services: [
      { serviceId: "apigw", x: 40, y: 180 },
      { serviceId: "ecs", x: 300, y: 180 },
      { serviceId: "sqs", x: 570, y: 80 },
      { serviceId: "sns", x: 570, y: 280 },
      { serviceId: "dynamodb", x: 850, y: 80 },
    ],
    connections: [
      { source: "apigw", target: "ecs", connectionType: "API Call" },
      { source: "ecs", target: "sqs", connectionType: "Message" },
      { source: "ecs", target: "sns", connectionType: "Event" },
      { source: "sqs", target: "dynamodb", connectionType: "Data Flow" },
    ],
  },
  {
    id: "serverless-api",
    name: "Serverless API",
    description: "A managed edge-to-function API with document storage and a dedicated secrets service for runtime credentials.",
    cloud: "azure",
    pattern: "Serverless",
    industry: "Enterprise SaaS",
    scale: "100K Users",
    priority: "Cost Optimization",
    traffic: "10K RPS",
    availability: "99.99%",
    consistency: "Strong",
    latency: "<100ms",
    icon: Cloud,
    highlights: ["Azure Front Door edge", "Functions compute", "Cosmos DB and Key Vault"],
    services: [
      { serviceId: "frontdoor", x: 40, y: 180 },
      { serviceId: "functions", x: 320, y: 180 },
      { serviceId: "cosmos", x: 610, y: 80 },
      { serviceId: "keyvault", x: 610, y: 280 },
    ],
    connections: [
      { source: "frontdoor", target: "functions", connectionType: "HTTPS" },
      { source: "functions", target: "cosmos", connectionType: "SQL / Database Connection" },
      { source: "functions", target: "keyvault", connectionType: "Grants access" },
    ],
  },
  {
    id: "streaming-analytics",
    name: "Streaming Analytics",
    description: "An event ingestion and processing pipeline that fans out to analytical storage and a query-friendly data store.",
    cloud: "gcp",
    pattern: "Event-Driven",
    industry: "Enterprise SaaS",
    scale: "1M+ Users",
    priority: "Performance",
    traffic: "100K RPS",
    availability: "99.99%",
    consistency: "Eventual",
    latency: "<500ms",
    icon: Activity,
    highlights: ["Pub/Sub event ingestion", "Dataflow processing", "Bigtable and Cloud Storage outputs"],
    services: [
      { serviceId: "pubsub", x: 40, y: 180 },
      { serviceId: "dataflow", x: 320, y: 180 },
      { serviceId: "bigtable", x: 610, y: 80 },
      { serviceId: "gcs", x: 610, y: 280 },
    ],
    connections: [
      { source: "pubsub", target: "dataflow", connectionType: "Message" },
      { source: "dataflow", target: "bigtable", connectionType: "Data Flow" },
      { source: "dataflow", target: "gcs", connectionType: "Data Flow" },
    ],
  },
];

function Page() {
  const navigate = useNavigate();
  const [startingTemplate, setStartingTemplate] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<StarterTemplate | null>(null);

  function requestTemplate(template: StarterTemplate) {
    if (startingTemplate) return;
    const currentContext = loadContext();
    if (currentContext) {
      setPendingTemplate(template);
      return;
    }

    void startTemplate(template);
  }

  async function startTemplate(template: StarterTemplate) {
    if (startingTemplate) return;
    setStartingTemplate(template.id);
    try {
      const graph = buildTemplateGraph(template);
      await clearSession();
      const context: ProjectContext = {
        name: template.name,
        cloud: template.cloud,
        pattern: template.pattern,
        scale: template.scale,
        industry: template.industry,
        priority: template.priority,
        traffic: template.traffic,
        availability: template.availability,
        consistency: template.consistency,
        latency: template.latency,
        workspaceId: crypto.randomUUID(),
      };
      // Write the context and graph together, and wait for the account sync to
      // settle before Designer joins its workspace and reads project state.
      await saveProject(context, graph);
      toast.success(`${template.name} is ready to edit`);
      setPendingTemplate(null);
      await navigate({ to: "/designer" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start this template.");
      setStartingTemplate(null);
    }
  }

  return (
    <AppShell>
      <PageHeader title={meta.heading} subtitle="Start with a working architecture, then edit, save, and review it in the Designer." />
      <div className="templates-page flex-1 overflow-y-auto bg-muted/20 p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Boxes className="size-5" /></span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">Starter architectures</h2>
                <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                  Each template creates a real project with service nodes, labeled connections, cloud settings, and review targets. Open it in Architecture Designer to customize and run the rule review.
                </p>
              </div>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            {STARTER_TEMPLATES.map((template) => {
              const Icon = template.icon;
              const isStarting = startingTemplate === template.id;
              return (
                <article key={template.id} className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:border-primary/35 hover:shadow-md sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold tracking-tight">{template.name}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">{template.cloud.toUpperCase()} · {template.pattern} · {template.industry}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-medium">{template.services.length} services</span>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-muted-foreground">{template.description}</p>
                  <div className="mt-4 space-y-2">
                    {template.highlights.map((highlight) => (
                      <div key={highlight} className="flex items-center gap-2 text-xs text-foreground/80">
                        <ShieldCheck className="size-3.5 shrink-0 text-primary" />{highlight}
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <div className="text-[11px] text-muted-foreground">{template.scale} · {template.availability} target</div>
                    <Button size="sm" onClick={() => requestTemplate(template)} disabled={startingTemplate !== null}>
                      {isStarting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                      {isStarting ? "Preparing…" : "Use template"}<ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Starting a template archives your current project in My Projects before opening the new design.
          </p>
        </div>
      </div>
      <AlertDialog open={pendingTemplate !== null} onOpenChange={(open) => { if (!open && !startingTemplate) setPendingTemplate(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive the current project and start this template?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingTemplate && (
                <>
                  <span className="font-medium text-foreground">{loadContext()?.name || "Your current project"}</span> will be archived in My Projects so you can reopen it later. The <span className="font-medium text-foreground">{pendingTemplate.name}</span> template will then be created with its starter services and connections and opened in Architecture Designer.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={startingTemplate !== null}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!pendingTemplate || startingTemplate !== null}
              onClick={(event) => {
                event.preventDefault();
                if (pendingTemplate) void startTemplate(pendingTemplate);
              }}
            >
              {startingTemplate ? "Preparing template…" : "Archive & use template"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function buildTemplateGraph(template: StarterTemplate): StoredGraph {
  const nodeId = (serviceId: string) => `${template.id}-${serviceId}`;
  const services = template.services.map((entry) => {
    const service = findService(template.cloud, entry.serviceId);
    if (!service) throw new Error(`${entry.serviceId} is unavailable in the ${template.cloud.toUpperCase()} catalog.`);
    return {
      id: nodeId(service.id),
      type: "service",
      position: { x: entry.x, y: entry.y },
      data: {
        serviceId: service.id,
        cloud: template.cloud,
        label: service.name,
        category: service.category,
      },
    };
  });
  const edges = template.connections.map((connection, index) => ({
    id: `${template.id}-edge-${index + 1}`,
    source: nodeId(connection.source),
    target: nodeId(connection.target),
    type: "routed",
    data: { connectionType: connection.connectionType, labelLane: 0 },
  }));
  return { nodes: services, edges };
}
