import { findService, type CloudId } from "./catalog";
import { normalizeConnectionType } from "./connectionSemantics";
import { rectContainsRect, rectForNode, type DiagramNodeLike } from "./boundaryGeometry";
import {
  analyzeArchitecture,
  type AnalysisResult,
  type ArchGraph,
  type ProjectContext,
} from "./ruleEngine";

export interface AnalysisDiagramNode extends Omit<DiagramNodeLike, "type"> {
  type?: string | undefined;
  data?: Record<string, unknown>;
}

export interface AnalysisDiagramEdge {
  id: string;
  source: string;
  target: string;
  data?: Record<string, unknown>;
}

const BOUNDARY_PRIORITY = [
  "database-layer",
  "service-boundary",
  "security-zone",
  "private-subnet",
  "public-subnet",
  "k8s",
  "az",
  "vpc",
  "region",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readDiagramNode(value: unknown): AnalysisDiagramNode | null {
  if (!isRecord(value)) return null;
  const id = value["id"];
  const position = value["position"];
  if (typeof id !== "string" || !isRecord(position)) return null;

  const x = position["x"];
  const y = position["y"];
  if (
    typeof x !== "number" ||
    !Number.isFinite(x) ||
    typeof y !== "number" ||
    !Number.isFinite(y)
  ) {
    return null;
  }

  const rawStyle = value["style"];
  const style = isRecord(rawStyle) ? rawStyle : undefined;
  const width = style?.["width"];
  const height = style?.["height"];
  const type = value["type"];
  const data = value["data"];

  return {
    id,
    ...(typeof type === "string" ? { type } : {}),
    position: { x, y },
    style: {
      ...(typeof width === "number" || typeof width === "string" ? { width } : {}),
      ...(typeof height === "number" || typeof height === "string" ? { height } : {}),
    },
    ...(isRecord(data) ? { data } : {}),
  };
}

function readDiagramEdge(value: unknown): AnalysisDiagramEdge | null {
  if (!isRecord(value)) return null;
  const id = value["id"];
  const source = value["source"];
  const target = value["target"];
  if (typeof id !== "string" || typeof source !== "string" || typeof target !== "string") return null;
  const data = value["data"];

  return {
    id,
    source,
    target,
    ...(isRecord(data) ? { data } : {}),
  };
}

function boundaryForNode(node: AnalysisDiagramNode, boundaries: AnalysisDiagramNode[]) {
  const nodeRect = rectForNode(node);
  const inside = boundaries.filter((boundary) => {
    const boundaryRect = rectForNode(boundary);
    const inner = {
      x: boundaryRect.x + 8,
      y: boundaryRect.y + 8,
      width: Math.max(0, boundaryRect.width - 16),
      height: Math.max(0, boundaryRect.height - 16),
    };
    return rectContainsRect(inner, nodeRect);
  });

  for (const kind of BOUNDARY_PRIORITY) {
    if (inside.some((boundary) => boundary.data?.["kind"] === kind)) return kind;
  }

  const firstKind = inside[0]?.data?.["kind"];
  return typeof firstKind === "string" ? firstKind : undefined;
}

function availabilityZoneForNode(
  node: AnalysisDiagramNode,
  boundaries: AnalysisDiagramNode[],
): string | undefined {
  const nodeRect = rectForNode(node);
  return boundaries.find((boundary) => {
    if (boundary.data?.["kind"] !== "az") return false;
    const boundaryRect = rectForNode(boundary);
    const inner = {
      x: boundaryRect.x + 8,
      y: boundaryRect.y + 8,
      width: Math.max(0, boundaryRect.width - 16),
      height: Math.max(0, boundaryRect.height - 16),
    };
    return rectContainsRect(inner, nodeRect);
  })?.id;
}

export function buildArchGraphFromDiagram(
  nodes: AnalysisDiagramNode[],
  edges: AnalysisDiagramEdge[],
  cloud: CloudId,
): ArchGraph {
  const boundaries = nodes.filter((node) => node.type === "boundary" && !node.hidden);
  const serviceNodes = nodes.filter((node) => node.type === "service");
  const graphNodes = serviceNodes.map((node) => {
    const serviceId = typeof node.data?.["serviceId"] === "string" ? node.data["serviceId"] : "";
    const nodeCloud =
      node.data?.["cloud"] === "aws" || node.data?.["cloud"] === "azure" || node.data?.["cloud"] === "gcp"
        ? node.data["cloud"]
        : cloud;
    const service = findService(nodeCloud, serviceId);

    return {
      id: node.id,
      serviceId,
      label: typeof node.data?.["label"] === "string" ? node.data["label"] : serviceId,
      caps: service?.caps ?? [],
      category: service?.category ??
        (typeof node.data?.["category"] === "string" ? node.data["category"] : "Unclassified"),
      cloud: nodeCloud,
      boundary: boundaryForNode(node, boundaries),
      availabilityZone: availabilityZoneForNode(node, boundaries),
      publicAccess: node.data?.["publicAccess"] === true,
    };
  });
  const graphEdges = edges.map((edge) => {
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    const sourceData = source?.data;
    const targetData = target?.data;
    const sourceCloud =
      sourceData?.["cloud"] === "aws" || sourceData?.["cloud"] === "azure" || sourceData?.["cloud"] === "gcp"
        ? sourceData["cloud"]
        : cloud;
    const targetCloud =
      targetData?.["cloud"] === "aws" || targetData?.["cloud"] === "azure" || targetData?.["cloud"] === "gcp"
        ? targetData["cloud"]
        : cloud;
    const sourceCaps =
      typeof sourceData?.["serviceId"] === "string"
        ? findService(sourceCloud, sourceData["serviceId"])?.caps ?? []
        : [];
    const targetCaps =
      typeof targetData?.["serviceId"] === "string"
        ? findService(targetCloud, targetData["serviceId"])?.caps ?? []
        : [];

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: normalizeConnectionType(
        edge.data?.["connectionType"],
        sourceCaps,
        targetCaps,
        typeof sourceData?.["serviceId"] === "string" ? sourceData["serviceId"] : undefined,
        typeof targetData?.["serviceId"] === "string" ? targetData["serviceId"] : undefined,
      ),
    };
  });

  return { nodes: graphNodes, edges: graphEdges };
}

export function analyzeStoredArchitecture(
  graph: unknown,
  context: ProjectContext,
): AnalysisResult | null {
  if (!isRecord(graph)) return null;
  const rawNodes = graph["nodes"];
  const rawEdges = graph["edges"];
  if (!Array.isArray(rawNodes) || !Array.isArray(rawEdges)) return null;

  const nodes: AnalysisDiagramNode[] = [];
  for (const value of rawNodes) {
    const node = readDiagramNode(value);
    if (!node) return null;
    nodes.push(node);
  }

  const edges: AnalysisDiagramEdge[] = [];
  for (const value of rawEdges) {
    const edge = readDiagramEdge(value);
    if (!edge) return null;
    edges.push(edge);
  }

  return analyzeArchitecture(buildArchGraphFromDiagram(nodes, edges, context.cloud), context);
}
