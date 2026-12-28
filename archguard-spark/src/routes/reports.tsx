import { createFileRoute } from "@tanstack/react-router";
import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { API_URL } from "@/lib/api";
import { PAGE_META } from "@/lib/pageMeta";
import { getArchitectureRoadmap, type AnalysisResult, type ProjectContext } from "@/lib/ruleEngine";
import { analyzeStoredArchitecture } from "@/lib/architectureGraph";
import { loadArchive, loadContext, loadGraph, type ArchivedProject, type StoredGraph } from "@/lib/session";

const meta = PAGE_META["reports"]!;

export const Route = createFileRoute("/reports")({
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

type Report = {
  id: "ecommerce-review" | "banking-compliance" | "telemetry-diagram";
  title: string;
  subtitle: string;
  format: "PDF" | "PNG";
  available: boolean;
};

type ReportProject = {
  id: string;
  context: ProjectContext;
  graph: StoredGraph;
};

function getLocalReportProjects(): ReportProject[] {
  const context = loadContext();
  const graph = loadGraph();
  return [
    ...(context ? [{ id: "active", context, graph: graph ?? { nodes: [], edges: [] } }] : []),
    ...loadArchive().map((project) => ({ id: project.id, context: project.context, graph: project.graph })),
  ];
}

function mergeReportProjects(...groups: ReportProject[][]): ReportProject[] {
  const byId = new Map<string, ReportProject>();
  for (const project of groups.flat()) byId.set(project.id, project);
  return [...byId.values()];
}

function selectReportProject(reportId: Report["id"], projects: ReportProject[]): ReportProject | null {
  const nameMatches = (name: string) => {
    const normalized = name.toLowerCase();
    if (reportId === "ecommerce-review") return /e.?commerce|retail|online store|shop/.test(normalized);
    if (reportId === "banking-compliance") return /bank|financial institution|core banking/.test(normalized);
    return /telemetry|observability pipeline/.test(normalized);
  };
  return projects.find((project) => nameMatches(project.context.name)) ?? null;
}

function Page() {
  const [projectSources, setProjectSources] = useState<ReportProject[]>(() => getLocalReportProjects());
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch(`${API_URL}/api/project`, { credentials: "include" }),
      fetch(`${API_URL}/api/projects`, { credentials: "include" }),
    ]).then(async ([activeResponse, archiveResponse]) => {
      if (!activeResponse.ok || !archiveResponse.ok) return;
      const [activeData, archiveData] = await Promise.all([
        activeResponse.json() as Promise<{ project?: { context?: ProjectContext; graph?: StoredGraph } | null }>,
        archiveResponse.json() as Promise<{ projects?: ArchivedProject[] }>,
      ]);
      const remote: ReportProject[] = [];
      if (activeData.project?.context) {
        remote.push({
          id: "active",
          context: activeData.project.context,
          graph: activeData.project.graph ?? { nodes: [], edges: [] },
        });
      }
      for (const project of archiveData.projects ?? []) {
        remote.push({ id: project.id, context: project.context, graph: project.graph });
      }
      if (!cancelled) setProjectSources((current) => mergeReportProjects(current, remote));
    }).catch(() => {
      // The account-scoped browser copy remains available when the API is offline.
    });
    return () => { cancelled = true; };
  }, []);

  const reports: Report[] = [
    {
      id: "ecommerce-review",
      title: "E-Commerce Platform — Full Review",
      subtitle: "PDF · live project architecture, findings and roadmap",
      format: "PDF",
      available: true,
    },
    {
      id: "banking-compliance",
      title: "Banking Core — Compliance Summary",
      subtitle: "PDF · live banking architecture and control evidence review",
      format: "PDF",
      available: true,
    },
    {
      id: "telemetry-diagram",
      title: "Telemetry Pipeline — Diagram Export",
      subtitle: "PNG · live telemetry architecture canvas",
      format: "PNG",
      available: true,
    },
  ];

  async function downloadReport(report: Report) {
    if (!report.available || loadingId) return;
    setLoadingId(report.id);
    const toastId = toast.loading("Downloading…");
    try {
      if (report.format === "PDF") {
        const isBanking = report.id === "banking-compliance";
        const sources = mergeReportProjects(projectSources, getLocalReportProjects());
        const project = selectReportProject(report.id, sources);
        const projectContext = project?.context ?? null;
        const liveGraph = project?.graph ?? null;
        const hasLiveArchitecture = hasBuiltArchitecture(liveGraph);
        const liveAnalysis = projectContext && hasLiveArchitecture
          ? analyzeStoredArchitecture(liveGraph, projectContext)
          : null;
        const projectNodes = liveGraph
          ? liveGraph.nodes.map(readNodeLabel).filter((label): label is string => Boolean(label))
          : [];
        const blocks = isBanking
          ? buildBankingReport(liveAnalysis, projectNodes, projectContext, liveGraph)
          : buildEcommerceReport(liveAnalysis, projectNodes, projectContext, liveGraph);
        const filename = isBanking
          ? "Banking-Core-Compliance-Summary.pdf"
          : "E-Commerce-Platform-Full-Review.pdf";
        triggerDownload(buildPdf(blocks, liveGraph), filename);
      } else {
        const sources = mergeReportProjects(projectSources, getLocalReportProjects());
        const project = selectReportProject("telemetry-diagram", sources);
        const graph = project && hasBuiltArchitecture(project.graph) ? project.graph : null;
        const png = graph ? await graphToPng(graph, project.context.name) : createNoDataPng("Telemetry Pipeline");
        triggerDownload(dataUrlToBlob(png), "Telemetry-Pipeline-Diagram-Export.png");
      }
      toast.success("Downloaded", { id: toastId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download this report.", { id: toastId });
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <AppShell>
      <PageHeader title={meta.heading} subtitle={meta.subtitle} />
      <div className="reports-page flex-1 overflow-y-auto p-6">
        <div className="mx-auto grid max-w-4xl gap-3">
          {reports.map((report) => {
            const isLoading = loadingId === report.id;
            const disabled = !report.available || loadingId !== null;
            return (
              <button
                key={report.id}
                type="button"
                className="report-card flex w-full items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3.5 text-left transition-[border-color,box-shadow,transform] duration-150 hover:border-gray-400 hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] active:scale-[0.995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => void downloadReport(report)}
                disabled={disabled}
                title={report.available ? undefined : "Generate review first"}
                aria-label={`${report.available ? "Download" : "Generate review first:"} ${report.title} (${report.format})`}
              >
                <div className="report-meta min-w-0">
                  <h3 className="text-sm font-medium">{report.title}</h3>
                  <p className="text-xs text-muted-foreground">{report.subtitle}</p>
                </div>
                <span
                  className="report-badge inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 px-2.5 py-1 text-xs font-medium text-primary"
                  title={report.format === "PDF" ? "Download PDF" : "Download PNG"}
                >
                  {isLoading ? <LoaderCircle className="size-3 animate-spin" aria-hidden="true" /> : <Download className="size-3" aria-hidden="true" />}
                  {report.format}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type PdfBlock = { kind: "title" | "subtitle" | "section" | "body" | "bullet" | "note"; text: string };

function buildEcommerceReport(
  analysis: AnalysisResult | null,
  projectNodes: string[],
  context: ProjectContext | null,
  graph: StoredGraph | null,
): PdfBlock[] {
  const generated = new Date().toLocaleString();
  const hasLiveArchitecture = hasBuiltArchitecture(graph);
  const score = analysis
    ? `Live rule-engine score: ${analysis.overall}/100 (${analysis.maturity})`
    : "No live review score is available because no matching saved architecture graph was found.";
  const inventory = projectNodes.length
    ? projectNodes.join(", ")
    : "No saved component inventory was found for the E-Commerce Platform project.";
  const profile = getProfileSummary(context, { project: "E-Commerce Platform", cloud: "Not recorded", pattern: "Not recorded", industry: "e-commerce", scale: "Not recorded" });
  return [
    { kind: "title", text: profile.project },
    { kind: "subtitle", text: "Architecture assessment | Full review" },
    { kind: "note", text: `ARCHGUARD AI  |  PROJECT REVIEW  |  GENERATED ${generated}` },
    { kind: "section", text: "Executive summary" },
    { kind: "body", text: hasLiveArchitecture
      ? `This assessment reviews the saved ${profile.project} architecture using its current component inventory, project targets and rule-engine results. The review emphasizes customer, order and payment journeys.`
      : `This is an E-Commerce Platform review template. No matching saved project architecture was found, so project-specific scores, findings and diagram content are omitted.` },
    { kind: "body", text: score },
    { kind: "section", text: "Project profile" },
    ...profile.blocks,
    { kind: "section", text: "Live architecture inventory" },
    { kind: "bullet", text: `Saved service inventory: ${inventory}` },
    { kind: "section", text: "Review focus" },
    { kind: "bullet", text: "Entry and traffic control: place managed edge protection and rate limits before public application endpoints; verify that administrative routes are not exposed." },
    { kind: "bullet", text: "Order processing: keep checkout and order APIs stateless where practical, isolate slow downstream work with durable queues, and make payment and order operations idempotent." },
    { kind: "bullet", text: "Data protection: encrypt customer and payment data, scope service identities to the minimum required permissions, and keep secrets out of application configuration." },
    { kind: "bullet", text: "Resilience: define health checks, timeouts, retry limits and dead-letter handling; confirm database failover and restore procedures against recovery targets." },
    { kind: "bullet", text: "Observability: correlate requests across services and alert on checkout success, payment failures, queue age, database saturation and latency." },
    ...buildReviewDetailBlocks(analysis, context, hasLiveArchitecture),
    { kind: "section", text: "Recommended next steps" },
    { kind: "body", text: "Validate the public request path from edge to order and payment services. Load-test the checkout journey at expected peak traffic, then review database capacity, queue backlogs and failure recovery. Record evidence for encryption, access reviews, backups and incident response in the project review." },
    { kind: "note", text: "Scope note: recommendations describe review areas for this project profile. Confirm each control against the current saved architecture and deployment evidence." },
  ];
}

function buildBankingReport(
  analysis: AnalysisResult | null,
  projectNodes: string[],
  context: ProjectContext | null,
  graph: StoredGraph | null,
): PdfBlock[] {
  const generated = new Date().toLocaleString();
  const hasLiveArchitecture = hasBuiltArchitecture(graph);
  const inventory = projectNodes.length
    ? projectNodes.join(", ")
    : "No saved component inventory was found for the Banking Core project.";
  const profile = getProfileSummary(context, { project: "Banking Core", cloud: "Not recorded", pattern: "Not recorded", industry: "banking", scale: "Not recorded" });
  return [
    { kind: "title", text: profile.project },
    { kind: "subtitle", text: "Compliance readiness | PCI DSS, SOC 2 and ISO 27001" },
    { kind: "note", text: `ARCHGUARD AI  |  CONTROL REVIEW WORKING PAPER  |  GENERATED ${generated}` },
    { kind: "section", text: "Executive summary" },
    { kind: "body", text: hasLiveArchitecture
      ? `This compliance readiness review is based on the saved ${profile.project} architecture and its current component inventory. It highlights architecture signals relevant to payment security, service controls and information security management; it does not attest control effectiveness.`
      : "This is a Banking Core compliance review template. No matching saved Banking Core architecture was found, so project-specific control signals, findings and diagram content are omitted." },
    { kind: "body", text: analysis ? `Live rule-engine score: ${analysis.overall}/100 (${analysis.maturity}). This score is an architecture signal, not a compliance rating.` : "No live architecture score is available for the Banking Core project." },
    { kind: "section", text: "Project profile" },
    ...profile.blocks,
    { kind: "section", text: "Live banking architecture inventory" },
    { kind: "bullet", text: `Saved service inventory: ${inventory}` },
    { kind: "section", text: "Observed control signals" },
    ...buildComplianceControlBlocks(projectNodes, hasLiveArchitecture),
    { kind: "section", text: "Live architecture findings" },
    ...buildComplianceFindingBlocks(analysis, hasLiveArchitecture),
    { kind: "section", text: "PCI DSS | cardholder data environment" },
    { kind: "bullet", text: "Map the cardholder data flow, document the system boundary and verify segmentation between the cardholder data environment and other workloads." },
    { kind: "bullet", text: "Verify encryption in transit and at rest, key ownership and rotation, and that sensitive authentication data is not retained in logs or application traces." },
    { kind: "bullet", text: "Review privileged access, MFA, service identities and access recertification for payment, database and cloud administration paths." },
    { kind: "section", text: "SOC 2 | security, availability and change controls" },
    { kind: "bullet", text: "Collect evidence for approved changes, separation of duties, vulnerability remediation and production access reviews." },
    { kind: "bullet", text: "Confirm incident escalation, customer-impact communications, monitoring coverage and tested backup restoration against defined recovery targets." },
    { kind: "section", text: "ISO 27001 | information security management" },
    { kind: "bullet", text: "Maintain risk owners and treatment decisions for critical assets, suppliers, identities and data stores." },
    { kind: "bullet", text: "Review asset classification, retention and deletion, supplier access, continuity exercises and corrective-action tracking." },
    { kind: "section", text: "Evidence to attach before sign-off" },
    { kind: "body", text: "Attach the current data-flow and trust-boundary diagrams, access review records, key and secret management evidence, vulnerability and change reports, logging retention settings, and recent recovery-test results. Map each item to its control owner and review date." },
    { kind: "note", text: "Assessment status: architecture-based readiness working paper. A detected service is only a design signal, not evidence that a control is configured or operating. Confirm scope and effectiveness with current artifacts and an authorized assessor." },
  ];
}

function buildComplianceControlBlocks(projectNodes: string[], hasLiveArchitecture: boolean): PdfBlock[] {
  if (!hasLiveArchitecture) {
    return [{ kind: "body", text: "No project-specific control signals are available because a matching Banking Core architecture was not found." }];
  }
  const controls = [
    { label: "Identity and privileged access", pattern: /iam|identity|entra|cognito|role|auth/i },
    { label: "Encryption and key management", pattern: /key vault|key management|kms|encryption|secret manager|secrets/i },
    { label: "Network security and filtering", pattern: /firewall|waf|security group|network security|ddos/i },
    { label: "Logging and monitoring", pattern: /monitor|cloudwatch|logging|log analytics|security command/i },
    { label: "Data storage and recovery", pattern: /database|sql|storage|backup|vault|snapshot/i },
  ];
  return controls.map(({ label, pattern }) => {
    const matches = projectNodes.filter((node) => pattern.test(node));
    return {
      kind: "bullet",
      text: `${label}: ${matches.length ? `architecture signal detected (${matches.join(", ")}); evidence still required` : "not identified in the saved component inventory; verify scope and evidence"}`,
    };
  });
}

function buildComplianceFindingBlocks(analysis: AnalysisResult | null, hasLiveArchitecture: boolean): PdfBlock[] {
  if (!hasLiveArchitecture) {
    return [{ kind: "body", text: "No live findings are available until a Banking Core architecture is saved." }];
  }
  if (!analysis?.issues.length) {
    return [{ kind: "body", text: "The current rule-engine review found no failing architecture rules. This does not establish compliance; the evidence checklist below still requires validation." }];
  }
  return analysis.issues.map(({ rule }) => ({
    kind: "bullet",
    text: `${rule.issue} (${rule.severity.toUpperCase()}): ${rule.recommendation}`,
  }));
}

function buildReviewDetailBlocks(
  analysis: AnalysisResult | null,
  context: ProjectContext | null,
  hasLiveArchitecture: boolean,
): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  const strengths = analysis?.strengths.map((item) => item.rule.strength) ?? [];
  const issues = analysis?.issues.map((item) => ({
    title: item.rule.issue,
    severity: item.rule.severity,
    description: item.rule.learn || "Review this finding against the current architecture and its operational evidence.",
    recommendation: item.rule.recommendation,
  })) ?? [];

  blocks.push({ kind: "section", text: `Strengths (${strengths.length})` });
  if (strengths.length) strengths.forEach((strength) => blocks.push({ kind: "bullet", text: strength }));
  else blocks.push({ kind: "body", text: hasLiveArchitecture ? "No strengths were identified by the current rule-engine review." : "No live strengths are available because a matching saved project architecture was not found." });

  blocks.push({ kind: "section", text: `Issues (${issues.length})` });
  if (issues.length) {
    issues.forEach((issue) => {
      blocks.push({ kind: "body", text: `${issue.title} | ${issue.severity.toUpperCase()}` });
      blocks.push({ kind: "body", text: issue.description });
    });
  } else {
    blocks.push({ kind: "body", text: hasLiveArchitecture ? "No issues were identified by the current rule-engine review." : "No live issues are available because a matching saved project architecture was not found." });
  }

  blocks.push({ kind: "section", text: `Fixes (${issues.length})` });
  if (issues.length) {
    issues.forEach((issue) => {
      blocks.push({ kind: "body", text: `${issue.title} | ${issue.severity.toUpperCase()}` });
      blocks.push({ kind: "bullet", text: issue.recommendation });
    });
  } else {
    blocks.push({ kind: "body", text: hasLiveArchitecture ? "No fixes were generated because the current project graph has no failing rules." : "No live fixes are available because a matching saved project architecture was not found." });
  }

  blocks.push(
    { kind: "section", text: "Architecture roadmap" },
  );
  const roadmap = analysis && context ? getArchitectureRoadmap(analysis, context) : [];
  if (roadmap.length) roadmap.forEach((step, index) => blocks.push({ kind: "bullet", text: `Step ${index + 1}. ${step}` }));
  else blocks.push({ kind: "body", text: "A project-specific roadmap will appear after a profile and project graph are saved." });
  return blocks;
}

function getProfileSummary(
  context: ProjectContext | null,
  fallback: { project: string; cloud: string; pattern: string; industry: string; scale: string },
) {
  const project = context?.name?.trim() || fallback.project;
  const cloud = context ? context.cloud.toUpperCase() : fallback.cloud;
  const pattern = context?.pattern || fallback.pattern;
  const industry = context?.industry || fallback.industry;
  const scale = context?.scale || fallback.scale;
  const blocks: PdfBlock[] = [
    { kind: "bullet", text: `Project: ${project}` },
    { kind: "bullet", text: `Cloud and architecture: ${cloud} | ${pattern}` },
    { kind: "bullet", text: `Industry and scale: ${industry} | ${scale}` },
  ];
  if (context) {
    blocks.push(
      { kind: "bullet", text: `Traffic target: ${context.traffic}` },
      { kind: "bullet", text: `Availability target: ${context.availability}` },
      { kind: "bullet", text: `Consistency target: ${context.consistency}` },
      { kind: "bullet", text: `Latency target: ${context.latency}` },
      { kind: "bullet", text: `Primary priority: ${context.priority}` },
    );
  } else {
    blocks.push({ kind: "note", text: "System targets are not saved in the current project profile; add them to the project setup for a more specific review." });
  }
  return { project, cloud, pattern, industry, scale, blocks };
}

function readNodeLabel(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const node = value as { label?: unknown; hidden?: unknown; data?: { label?: unknown } };
  if (node.hidden === true) return null;
  const label = node.data?.label ?? node.label;
  return typeof label === "string" ? label : null;
}

function buildPdf(blocks: PdfBlock[], graph: StoredGraph | null) {
  const pageStreams: string[] = [];
  let commands: string[] = [];
  let y = 770;
  const startPage = () => {
    commands = [
      "0.04 0.34 0.37 rg",
      "BT /F2 9 Tf 48 810 Td (ARCHGUARD AI  |  ARCHITECTURE REVIEW) Tj ET",
      "0.82 0.86 0.89 RG 48 798 m 564 798 l S",
    ];
    y = 770;
  };
  const finishPage = (pageNumber: number) => {
    commands.push("0.82 0.86 0.89 RG 48 42 m 564 42 l S");
    commands.push(`0.35 0.39 0.43 rg BT /F1 8 Tf 48 27 Td (CONFIDENTIAL - PROJECT REVIEW WORKING DOCUMENT) Tj ET`);
    commands.push(`0.35 0.39 0.43 rg BT /F1 8 Tf 520 27 Td (${pageNumber}) Tj ET`);
    pageStreams.push(commands.join("\n"));
  };
  startPage();
  for (const block of blocks) {
    const fontSize = block.kind === "title" ? 25 : block.kind === "subtitle" ? 12 : block.kind === "section" ? 13 : block.kind === "note" ? 8.5 : 9.5;
    const lineHeight = block.kind === "title" ? 31 : block.kind === "subtitle" ? 18 : block.kind === "section" ? 19 : block.kind === "note" ? 12 : 14;
    const maxLength = block.kind === "title" ? 42 : block.kind === "subtitle" ? 72 : block.kind === "note" ? 112 : 96;
    const lines = wrapPdfLine(toAscii(block.text), maxLength);
    const gap = block.kind === "section" ? 8 : block.kind === "title" ? 0 : 3;
    if (y - gap - lines.length * lineHeight < 58) {
      finishPage(pageStreams.length + 1);
      startPage();
    }
    y -= gap;
    if (block.kind === "section") {
      commands.push("0.04 0.34 0.37 rg");
      commands.push(`48 ${y} m 52 ${y} l S`);
      commands.push(`0.06 0.09 0.13 rg BT /F2 ${fontSize} Tf 62 ${y - 3} Td (${escapePdfText(lines[0] ?? "")}) Tj ET`);
      y -= lineHeight;
      continue;
    }
    const font = block.kind === "title" || block.kind === "note" ? "F2" : "F1";
    const color = block.kind === "title" ? "0.06 0.09 0.13" : block.kind === "note" ? "0.35 0.39 0.43" : "0.14 0.18 0.22";
    for (const line of lines) {
      const text = block.kind === "bullet" ? `- ${line}` : line;
      const x = block.kind === "bullet" ? 58 : 48;
      commands.push(`${color} rg BT /${font} ${fontSize} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`);
      y -= lineHeight;
    }
  }
  if (hasBuiltArchitecture(graph)) {
    finishPage(pageStreams.length + 1);
    startPage();
    commands.push("0.06 0.09 0.13 rg BT /F2 18 Tf 48 766 Td (Architecture snapshot) Tj ET");
    commands.push("0.35 0.39 0.43 rg BT /F1 9 Tf 48 748 Td (Live project canvas at export time) Tj ET");
    drawArchitectureSnapshot(commands, graph);
    finishPage(pageStreams.length + 1);
  } else {
    finishPage(pageStreams.length + 1);
  }

  const firstPageObject = 5;
  const pageReferences = pageStreams.map((_, index) => `${firstPageObject + index * 2} 0 R`).join(" ");
  const objects = [
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [${pageReferences}] /Count ${pageStreams.length} >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`,
  ];
  pageStreams.forEach((stream, index) => {
    const pageObject = firstPageObject + index * 2;
    const contentObject = pageObject + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObject} 0 R >>`);
    objects.push(`<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

function wrapPdfLine(text: string, maxLength: number) {
  const words = text.split(/\s+/);
  const result: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxLength) {
      result.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) result.push(line);
  return result;
}

function toAscii(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "-");
}

function escapePdfText(value: string) {
  return value.replace(/[\\()]/g, "\\$&");
}

function dataUrlToBlob(dataUrl: string) {
  const [metadata, encoded] = dataUrl.split(",");
  if (!metadata || !encoded) throw new Error("Could not encode the diagram image.");
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: "image/png" });
}

function createNoDataPng(projectName: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 800;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create the no-data diagram image.");
  context.fillStyle = "#f4f7fa";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.strokeStyle = "#cbd5e1";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(100, 100, 1200, 600, 24);
  context.fill();
  context.stroke();
  context.fillStyle = "#0f766e";
  context.font = "700 22px Arial";
  context.fillText("ARCHGUARD AI  |  DIAGRAM EXPORT", 160, 170);
  context.fillStyle = "#0f172a";
  context.font = "700 42px Arial";
  context.fillText(`No ${projectName} architecture data found`, 160, 270);
  context.fillStyle = "#475569";
  context.font = "24px Arial";
  context.fillText("No matching saved project with diagram components was available", 160, 330);
  context.fillText("when this export was generated.", 160, 368);
  context.strokeStyle = "#e2e8f0";
  context.beginPath();
  context.moveTo(160, 420);
  context.lineTo(1240, 420);
  context.stroke();
  context.fillStyle = "#0f172a";
  context.font = "700 24px Arial";
  context.fillText("To create this export", 160, 480);
  context.fillStyle = "#334155";
  context.font = "22px Arial";
  context.fillText(`Create or save a project named ${projectName} with its service nodes and connections,`, 160, 530);
  context.fillText("then download the Diagram Export again.", 160, 566);
  context.fillStyle = "#64748b";
  context.font = "18px Arial";
  context.fillText(`Generated ${new Date().toLocaleString()} · No project architecture data was substituted`, 160, 650);
  return canvas.toDataURL("image/png");
}

async function graphToPng(graph: StoredGraph, projectName: string) {
  const nodes = graph.nodes.map(toPositionedNode).filter((node): node is PositionedNode => node !== null);
  if (nodes.length === 0) throw new Error("Generate review first");
  const padding = 48;
  const minX = Math.min(...nodes.map((node) => node.position.x));
  const minY = Math.min(...nodes.map((node) => node.position.y));
  const maxX = Math.max(...nodes.map((node) => node.position.x + node.width));
  const maxY = Math.max(...nodes.map((node) => node.position.y + node.height));
  const width = Math.max(640, maxX - minX + padding * 2);
  const height = Math.max(360, maxY - minY + padding * 2);
  const root = document.createElement("div");
  Object.assign(root.style, {
    position: "fixed", left: "-10000px", top: "0", width: `${width}px`, height: `${height}px`,
    overflow: "hidden", background: "#f8fafc", fontFamily: "Arial, sans-serif",
  });
  const title = document.createElement("div");
  title.textContent = `${projectName} Architecture`;
  Object.assign(title.style, { position: "absolute", left: "24px", top: "18px", fontSize: "20px", fontWeight: "700", color: "#0f172a" });
  root.append(title);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.style.position = "absolute";
  svg.style.inset = "0";
  for (const rawEdge of graph.edges) {
    const edge = rawEdge as { source?: string; target?: string };
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    if (!source || !target) continue;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", String(source.position.x - minX + padding + source.width));
    line.setAttribute("y1", String(source.position.y - minY + padding + source.height / 2));
    line.setAttribute("x2", String(target.position.x - minX + padding));
    line.setAttribute("y2", String(target.position.y - minY + padding + target.height / 2));
    line.setAttribute("stroke", "#64748b");
    line.setAttribute("stroke-width", "2");
    svg.append(line);
  }
  root.append(svg);
  for (const node of nodes) {
    const card = document.createElement("div");
    card.textContent = node.label;
    Object.assign(card.style, {
      position: "absolute", left: `${node.position.x - minX + padding}px`, top: `${node.position.y - minY + padding}px`,
      width: `${node.width}px`, minHeight: `${node.height}px`, boxSizing: "border-box", display: "flex", alignItems: "center",
      padding: "10px 14px", border: "1px solid #94a3b8", borderRadius: "10px", background: "#ffffff",
      color: "#0f172a", fontSize: "13px", fontWeight: "600", boxShadow: "0 2px 8px rgba(15,23,42,.08)", zIndex: "1",
    });
    root.append(card);
  }
  document.body.append(root);
  try {
    const { toPng } = await import("html-to-image");
    return await toPng(root, { pixelRatio: 2, backgroundColor: "#f8fafc" });
  } finally {
    root.remove();
  }
}

type PositionedNode = {
  id: string;
  label: string;
  type: string;
  position: { x: number; y: number };
  width: number;
  height: number;
};


function hasBuiltArchitecture(graph: StoredGraph | null): graph is StoredGraph {
  return Boolean(graph?.nodes.some((value) => {
    if (!value || typeof value !== "object") return false;
    const node = value as { type?: unknown; hidden?: unknown; data?: { serviceId?: unknown } };
    if (node.hidden === true) return false;
    return node.type === "service" || typeof node.data?.serviceId === "string";
  }));
}

function drawArchitectureSnapshot(commands: string[], graph: StoredGraph) {
  const nodes = graph.nodes.map(toPositionedNode).filter((node): node is PositionedNode => node !== null);
  const services = nodes.filter((node) => node.type === "service" || node.type === "boundary" || node.type === "text");
  if (services.length === 0) return;

  const padding = 12;
  const minX = Math.min(...services.map((node) => node.position.x));
  const minY = Math.min(...services.map((node) => node.position.y));
  const maxX = Math.max(...services.map((node) => node.position.x + node.width));
  const maxY = Math.max(...services.map((node) => node.position.y + node.height));
  const scale = Math.min(500 / Math.max(1, maxX - minX + padding * 2), 620 / Math.max(1, maxY - minY + padding * 2));
  const drawnWidth = (maxX - minX + padding * 2) * scale;
  const drawnHeight = (maxY - minY + padding * 2) * scale;
  const offsetX = (612 - drawnWidth) / 2;
  const topY = 728;
  const point = (x: number, y: number) => ({
    x: offsetX + (x - minX + padding) * scale,
    y: topY - (y - minY + padding) * scale,
  });

  commands.push("0.55 0.62 0.68 RG 1.2 w");
  for (const rawEdge of graph.edges) {
    if (!rawEdge || typeof rawEdge !== "object") continue;
    const edge = rawEdge as { source?: string; target?: string };
    const source = services.find((node) => node.id === edge.source);
    const target = services.find((node) => node.id === edge.target);
    if (!source || !target) continue;
    const from = point(source.position.x + source.width / 2, source.position.y + source.height / 2);
    const to = point(target.position.x + target.width / 2, target.position.y + target.height / 2);
    commands.push(`${from.x.toFixed(1)} ${from.y.toFixed(1)} m ${to.x.toFixed(1)} ${to.y.toFixed(1)} l S`);
  }

  for (const node of services) {
    const topLeft = point(node.position.x, node.position.y);
    const width = Math.max(48, node.width * scale);
    const height = Math.max(26, node.height * scale);
    const bottomY = topLeft.y - height;
    if (node.type === "boundary") {
      commands.push("0.91 0.95 0.97 rg 0.45 0.58 0.67 RG");
    } else {
      commands.push("1 1 1 rg 0.04 0.34 0.37 RG");
    }
    commands.push(`${topLeft.x.toFixed(1)} ${bottomY.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)} re B`);
    const labelLines = wrapPdfLine(toAscii(node.label), Math.max(10, Math.floor((width - 12) / 5))).slice(0, 2);
    const fontSize = Math.max(6, Math.min(9, 8 * scale));
    const firstLineY = bottomY + height / 2 + (labelLines.length > 1 ? fontSize * 0.65 : 0);
    labelLines.forEach((line, index) => {
      const textWidth = line.length * fontSize * 0.52;
      const textX = topLeft.x + Math.max(5, (width - textWidth) / 2);
      const textY = firstLineY - index * (fontSize + 2);
      commands.push(`0.06 0.09 0.13 rg BT /F1 ${fontSize.toFixed(1)} Tf ${textX.toFixed(1)} ${textY.toFixed(1)} Td (${escapePdfText(line)}) Tj ET`);
    });
  }
}

function toPositionedNode(value: unknown): PositionedNode | null {
  if (!value || typeof value !== "object") return null;
  const node = value as {
    id?: unknown;
    type?: unknown;
    hidden?: unknown;
    label?: unknown;
    position?: { x?: unknown; y?: unknown };
    data?: { label?: unknown };
    width?: unknown;
    height?: unknown;
    style?: { width?: unknown; height?: unknown };
  };
  if (node.hidden === true ||
    typeof node.position?.x !== "number" ||
    typeof node.position.y !== "number"
  ) return null;
  return {
    id: String(node.id ?? ""),
    label: String(node.data?.label ?? node.label ?? "Service"),
    type: typeof node.type === "string" ? node.type : "service",
    position: { x: node.position.x, y: node.position.y },
    width: typeof node.width === "number" ? node.width : typeof node.style?.width === "number" ? node.style.width : 180,
    height: typeof node.height === "number" ? node.height : typeof node.style?.height === "number" ? node.style.height : 56,
  };
}
