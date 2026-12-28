import { canNestBoundary, classifyBoundaryPlacement } from "./boundaryPolicy";
import type { BoundaryKind, Capability, CloudId } from "./catalog";

export interface DiagramNodeLike {
  id: string;
  type?: string | undefined;
  position: { x: number; y: number };
  style?:
    | {
        width?: number | string | undefined;
        height?: number | string | undefined;
      }
    | undefined;
  data?: Record<string, unknown> | undefined;
  hidden?: boolean | undefined;
  zIndex?: number | undefined;
}

export interface PlacementService {
  id: string;
  category: string;
  caps: Capability[];
}

export interface BoundaryGeometryOptions {
  cloud: CloudId;
  resolveService: (node: DiagramNodeLike) => PlacementService | undefined;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const NODE_W = 176;
export const NODE_H = 66;
export const BOUNDARY_W = 380;
export const BOUNDARY_H = 240;

const BOUNDARY_PADDING = 24;
const BOUNDARY_LABEL_SPACE = 18;
const BOUNDARY_MIN_W = 160;
const BOUNDARY_MIN_H = 80;
const NEST_INSET = 8;
const MAX_RECT_SIZE = 100_000;
const MIN_COORDINATE = -1_000_000;
const MAX_COORDINATE = 1_000_000;

const BOUNDARY_DEPTH: Record<string, number> = {
  region: 0,
  vpc: 1,
  az: 2,
  "security-boundary": 3,
  "security-zone": 3,
  "public-subnet": 4,
  "private-subnet": 4,
  "database-layer": 4,
  k8s: 5,
  "service-group": 5,
  "service-boundary": 5,
};

export function boundaryDepth(kind?: string): number {
  if (!kind) return 6;
  return BOUNDARY_DEPTH[kind] ?? 6;
}

export function isBoundaryNode(node: DiagramNodeLike): boolean {
  return node.type === "boundary";
}

export function getBoundaryKind(node: DiagramNodeLike): BoundaryKind | undefined {
  if (!isBoundaryNode(node)) return undefined;
  return (node.data as { kind?: BoundaryKind } | undefined)?.kind;
}

function finiteDimension(value: number | string | undefined, fallback: number): number {
  const numeric = Number(value ?? fallback);
  return Number.isFinite(numeric) && numeric > 0 ? Math.min(numeric, MAX_RECT_SIZE) : fallback;
}

function safeCoordinate(value: number): number {
  return Number.isFinite(value) ? Math.max(MIN_COORDINATE, Math.min(MAX_COORDINATE, value)) : 0;
}

function sizeOf(node: DiagramNodeLike) {
  return {
    width: finiteDimension(node.style?.width, isBoundaryNode(node) ? BOUNDARY_W : NODE_W),
    height: finiteDimension(node.style?.height, isBoundaryNode(node) ? BOUNDARY_H : NODE_H),
  };
}

export function rectForNode(node: DiagramNodeLike): Rect {
  const size = sizeOf(node);
  return {
    x: safeCoordinate(node.position?.x ?? 0),
    y: safeCoordinate(node.position?.y ?? 0),
    width: size.width,
    height: size.height,
  };
}

export function inflateRect(rect: Rect, pad: number): Rect {
  const safePad = Number.isFinite(pad) ? Math.max(0, Math.min(MAX_RECT_SIZE, pad)) : 0;
  return {
    x: safeCoordinate(rect.x - safePad),
    y: safeCoordinate(rect.y - safePad),
    width: Math.min(MAX_RECT_SIZE, rect.width + safePad * 2),
    height: Math.min(MAX_RECT_SIZE, rect.height + safePad * 2),
  };
}

export function inflateRectXY(rect: Rect, padX: number, padY: number): Rect {
  const xPad = Number.isFinite(padX) ? Math.max(0, padX) : 0;
  const yPad = Number.isFinite(padY) ? Math.max(0, padY) : 0;
  return {
    x: safeCoordinate(rect.x - xPad),
    y: safeCoordinate(rect.y - yPad),
    width: Math.min(MAX_RECT_SIZE, rect.width + xPad * 2),
    height: Math.min(MAX_RECT_SIZE, rect.height + yPad * 2),
  };
}

export function moveRect(rect: Rect, dx: number, dy: number): Rect {
  return { ...rect, x: safeCoordinate(rect.x + dx), y: safeCoordinate(rect.y + dy) };
}

export function rectIntersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function rectContainsRect(outer: Rect, inner: Rect): boolean {
  return (
    outer.x <= inner.x &&
    outer.y <= inner.y &&
    outer.x + outer.width >= inner.x + inner.width &&
    outer.y + outer.height >= inner.y + inner.height
  );
}

export function rectCenter(rect: Rect) {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

export function unionRect(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = rects[0]!.x;
  let minY = rects[0]!.y;
  let maxX = rects[0]!.x + rects[0]!.width;
  let maxY = rects[0]!.y + rects[0]!.height;
  for (const rect of rects.slice(1)) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function insetRect(rect: Rect, inset: number): Rect {
  return {
    x: rect.x + inset,
    y: rect.y + inset,
    width: Math.max(0, rect.width - inset * 2),
    height: Math.max(0, rect.height - inset * 2),
  };
}

function fitBoundaryRect(members: Rect[]): Rect | null {
  const union = unionRect(members);
  if (!union) return null;
  return {
    x: safeCoordinate(Math.round(union.x - BOUNDARY_PADDING)),
    y: safeCoordinate(Math.round(union.y - BOUNDARY_PADDING - BOUNDARY_LABEL_SPACE)),
    width: Math.min(MAX_RECT_SIZE, Math.max(BOUNDARY_MIN_W, Math.round(union.width + BOUNDARY_PADDING * 2))),
    height: Math.min(
      MAX_RECT_SIZE,
      Math.max(BOUNDARY_MIN_H, Math.round(union.height + BOUNDARY_PADDING * 2 + BOUNDARY_LABEL_SPACE)),
    ),
  };
}

function nodeKind(node: DiagramNodeLike): string {
  if (node.type === "boundary") return getBoundaryKind(node) ?? "";
  return String((node.data as { kind?: string } | undefined)?.kind ?? node.type ?? "");
}

function resolveServicePlacement(boundary: BoundaryKind, node: DiagramNodeLike, opts: BoundaryGeometryOptions) {
  const service = opts.resolveService(node);
  if (!service) return "Allowed" as const;
  return classifyBoundaryPlacement(boundary, service, opts.cloud);
}

function isContainedBy(boundary: DiagramNodeLike, node: DiagramNodeLike, inset = 0): boolean {
  return rectContainsRect(insetRect(rectForNode(boundary), inset), rectForNode(node));
}

function fitOneBoundary<T extends DiagramNodeLike>(boundary: T, nodes: T[]) {
  const kind = getBoundaryKind(boundary);
  if (!kind) return false;

  const serviceMembers = nodes.filter((node) =>
    node.id !== boundary.id &&
    node.type !== "boundary" &&
    node.type !== "text" &&
    isContainedBy(boundary, node),
  );

  const childBoundaries = nodes.filter((node) => {
    if (node.type !== "boundary" || node.id === boundary.id || node.hidden) return false;
    const childKind = getBoundaryKind(node);
    return Boolean(
      childKind &&
      boundaryDepth(childKind) > boundaryDepth(kind) &&
      canNestBoundary(kind, childKind) &&
      isContainedBy(boundary, node, NEST_INSET),
    );
  });

  const members = [
    ...serviceMembers.map(rectForNode),
    ...childBoundaries.map((child) => inflateRect(rectForNode(child), NEST_INSET)),
  ];
  const fitted = fitBoundaryRect(members);
  if (!fitted) {
    boundary.hidden = true;
    return false;
  }

  boundary.hidden = false;
  boundary.position.x = fitted.x;
  boundary.position.y = fitted.y;
  boundary.style = { ...(boundary.style ?? {}), width: fitted.width, height: fitted.height };
  return true;
}

function moveContainedGroup<T extends DiagramNodeLike>(boundary: T, nodes: T[], dx: number, dy: number) {
  const boundaryRect = rectForNode(boundary);
  for (const node of nodes) {
    if (node.id === boundary.id || !isContainedBy(boundary, node)) continue;
    node.position.x = safeCoordinate(node.position.x + dx);
    node.position.y = safeCoordinate(node.position.y + dy);
  }
  boundary.position.x = safeCoordinate(boundary.position.x + dx);
  boundary.position.y = safeCoordinate(boundary.position.y + dy);
  return boundaryRect;
}

function resolveSiblingOverlaps<T extends DiagramNodeLike>(nodes: T[]) {
  const boundaries = nodes
    .filter((node) => node.type === "boundary" && !node.hidden)
    .sort((a, b) => boundaryDepth(nodeKind(a)) - boundaryDepth(nodeKind(b)));

  for (let i = 0; i < boundaries.length; i++) {
    const first = boundaries[i]!;
    const firstKind = getBoundaryKind(first);
    if (!firstKind) continue;
    for (let j = i + 1; j < boundaries.length; j++) {
      const later = boundaries[j]!;
      const laterKind = getBoundaryKind(later);
      if (!laterKind || boundaryDepth(firstKind) !== boundaryDepth(laterKind)) continue;
      if (canNestBoundary(firstKind, laterKind) && isContainedBy(first, later, NEST_INSET)) continue;
      if (canNestBoundary(laterKind, firstKind) && isContainedBy(later, first, NEST_INSET)) continue;

      const firstRect = rectForNode(first);
      const laterRect = rectForNode(later);
      if (!rectIntersects(firstRect, laterRect)) continue;
      const requiredShift = firstRect.x + firstRect.width - laterRect.x + 12;
      const snappedShift = Math.ceil(Math.max(12, requiredShift) / 12) * 12;
      moveContainedGroup(later, nodes, snappedShift, 0);
    }
  }
}

export interface BoundaryPlacementIssue {
  boundaryId: string;
  boundaryKind: BoundaryKind;
  serviceId: string;
  message: string;
}

export function validateBoundaryPlacements(
  nodes: DiagramNodeLike[],
  opts: BoundaryGeometryOptions,
): BoundaryPlacementIssue[] {
  const issues: BoundaryPlacementIssue[] = [];
  for (const boundary of nodes.filter(isBoundaryNode)) {
    const kind = getBoundaryKind(boundary);
    if (!kind) continue;
    for (const node of nodes) {
      if (node.type !== "service" || node.hidden || !isContainedBy(boundary, node, NEST_INSET)) continue;
      const service = opts.resolveService(node);
      if (!service || resolveServicePlacement(kind, node, opts) !== "External") continue;
      issues.push({
        boundaryId: boundary.id,
        boundaryKind: kind,
        serviceId: service.id,
        message: `${service.id} is inside ${kind}, where its placement is external.`,
      });
    }
  }
  return issues;
}

/** Fits only nodes the user has placed inside each boundary; auto-layout supplies semantic placement. */
export function normalizeBoundaryLayout<T extends DiagramNodeLike>(nodes: T[], opts: BoundaryGeometryOptions): T[] {
  if (nodes.length === 0) return nodes;

  const next = nodes.map((node) => ({
    ...node,
    position: { x: safeCoordinate(node.position?.x ?? 0), y: safeCoordinate(node.position?.y ?? 0) },
    style: node.style
      ? {
          ...node.style,
          ...(node.type === "boundary"
            ? {
                width: finiteDimension(node.style.width, BOUNDARY_W),
                height: finiteDimension(node.style.height, BOUNDARY_H),
              }
            : {}),
        }
      : node.style,
    data: node.data ? { ...node.data } : node.data,
  })) as T[];

  // Move later same-level sibling groups apart before fitting, keeping their
  // contents together so the correction does not break manual containment.
  resolveSiblingOverlaps(next);

  // Fit deepest containers first so parent bounds include the final child rect
  // and preserve a visible 8px gap around nested outlines.
  const ordered = next
    .filter(isBoundaryNode)
    .sort((a, b) => boundaryDepth(nodeKind(b)) - boundaryDepth(nodeKind(a)));
  for (const boundary of ordered) fitOneBoundary(boundary, next);

  const visibleBoundaries = next.filter((node) => node.type === "boundary" && !node.hidden);
  for (const boundary of visibleBoundaries) {
    const parents = visibleBoundaries.filter((candidate) =>
      candidate.id !== boundary.id &&
      canNestBoundary(getBoundaryKind(candidate)!, getBoundaryKind(boundary)!) &&
      isContainedBy(candidate, boundary, NEST_INSET),
    );
    boundary.zIndex = 100 + parents.length * 10;
  }

  if (import.meta.env.DEV) {
    const issues = validateBoundaryPlacements(next, opts);
    const siblings = next.filter((node) => node.type === "boundary" && !node.hidden);
    for (let i = 0; i < siblings.length; i++) {
      const a = siblings[i]!;
      const aKind = getBoundaryKind(a);
      if (!aKind) continue;
      for (const b of siblings.slice(i + 1)) {
        const bKind = getBoundaryKind(b);
        if (!bKind || boundaryDepth(aKind) !== boundaryDepth(bKind)) continue;
        if (rectIntersects(rectForNode(a), rectForNode(b))) {
          issues.push({
            boundaryId: a.id,
            boundaryKind: aKind,
            serviceId: b.id,
            message: `Sibling boundaries ${a.id} and ${b.id} overlap.`,
          });
        }
      }
    }
    if (issues.length > 0) console.warn("[Architecture Designer] Boundary placement invariant:", issues);
  }

  return next;
}
