import { findService, type CloudId } from "./catalog";
import { normalizeConnectionType } from "./connectionSemantics";
import { rectContainsRect, rectForNode, type DiagramNodeLike } from "./boundaryGeometry";
import {
  analyzeArchitecture,
  type AnalysisResult,
  type ArchGraph,
  type ProjectContext,
} from "./ruleEngine";

export interface AnalysisDiagramNode extends DiagramNodeLike {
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
  if (!isRecord(value) || typeof value.id !== "string" || !isRecord(value.position)) return null;
  if (
    typeof value.position.x !== "number" ||
    !Number.isFinite(value.position.x) ||
    typeof value.position.y !== "number" ||
    !Number.isFinite(value.position.y)
  ) {
    return null;
  }

  const style = isRecord(value.style) ? value.style : undefined;
  const width = style?.width;
  const height = style?.height;

  return {
    id: value.id,
    type: typeof value.type === "string" ? value.type : undefined,
    position: { x: value.position.x, y: value.position.y },
    style: {
      width: typeof width === "number" || typeof width === "string" ? width : undefined,
      height: typeof height === "number" || typeof height === "string" ? height : undefined,
    },
    data: isRecord(value.data) ? value.data : undefined,
  };
}

function readDiagramEdge(value: unknown): AnalysisDiagramEdge | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.source !== "string" ||
    typeof value.target !== "string"
  ) {
    return null;
  }

  return {
    id: value.id,
    source: value.source,
    target: value.target,
    data: isRecord(value.data) ? value.data : undefined,
  };
}

function boundaryForNode(node: AnalysisDiagramNode, boundaries: AnalysisDiagramNode[]) {
  const nodeRect = rectForNode(node);
  const inside = boundaries.filter((boundary) => {
    const boundaryRect = rectForNode(boundary);
    const inner = {
      x: boundaryRect.x + 18,
      y: boundaryRect.y + 18,
      width: Math.max(0, boundaryRect.width - 36),
      height: Math.max(0, boundaryRect.height - 36),
    };
    return rectContainsRect(inner, nodeRect);
  });

  for (const kind of BOUNDARY_PRIORITY) {
    if (inside.some((boundary) => boundary.data?.kind === kind)) return kind;
  }

  const firstKind = inside[0]?.data?.kind;
  return typeof firstKind === "string" ? firstKind : undefined;
}

export function buildArchGraphFromDiagram(
  nodes: AnalysisDiagramNode[],
  edges: AnalysisDiagramEdge[],
  cloud: CloudId,
): ArchGraph {
  const boundaries = nodes.filter((node) => node.type === "boundary");
  const serviceNodes = nodes.filter((node) => node.type === "service");
  const graphNodes = serviceNodes.map((node) => {
    const serviceId = typeof node.data?.serviceId === "string" ? node.data.serviceId : "";
    const nodeCloud =
      node.data?.cloud === "aws" || node.data?.cloud === "azure" || node.data?.cloud === "gcp"
        ? node.data.cloud
        : cloud;
    const service = findService(nodeCloud, serviceId);

    return {
      id: node.id,
      serviceId,
      label: typeof node.data?.label === "string" ? node.data.label : serviceId,
      caps: service?.caps ?? [],
      cloud: nodeCloud,
      boundary: boundaryForNode(node, boundaries),
    };
  });
  const graphEdges = edges.map((edge) => {
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    const sourceData = source?.data;
    const targetData = target?.data;
    const sourceCloud =
      sourceData?.cloud === "aws" || sourceData?.cloud === "azure" || sourceData?.cloud === "gcp"
        ? sourceData.cloud
        : cloud;
    const targetCloud =
      targetData?.cloud === "aws" || targetData?.cloud === "azure" || targetData?.cloud === "gcp"
        ? targetData.cloud
        : cloud;
    const sourceCaps =
      typeof sourceData?.serviceId === "string"
        ? findService(sourceCloud, sourceData.serviceId)?.caps ?? []
        : [];
    const targetCaps =
      typeof targetData?.serviceId === "string"
        ? findService(targetCloud, targetData.serviceId)?.caps ?? []
        : [];

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: normalizeConnectionType(edge.data?.connectionType, sourceCaps, targetCaps),
    };
  });

  return { nodes: graphNodes, edges: graphEdges };
}

export function analyzeStoredArchitecture(
  graph: unknown,
  context: ProjectContext,
): AnalysisResult | null {
  if (!isRecord(graph) || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return null;

  const nodes: AnalysisDiagramNode[] = [];
  for (const value of graph.nodes) {
    const node = readDiagramNode(value);
    if (!node) return null;
    nodes.push(node);
  }

  const edges: AnalysisDiagramEdge[] = [];
  for (const value of graph.edges) {
    const edge = readDiagramEdge(value);
    if (!edge) return null;
    edges.push(edge);
  }

  return analyzeArchitecture(buildArchGraphFromDiagram(nodes, edges, context.cloud), context);
}
