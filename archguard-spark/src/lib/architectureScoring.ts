import { API_URL } from "./api";
import {
  PILLARS,
  type AnalysisResult,
  type ArchGraph,
  type Pillar,
  type ProjectContext,
  type ScoreResult,
} from "./ruleEngine";

interface ArchitectureScoreResponse {
  pillars: Record<Pillar, number>;
}

const MAX_GEMINI_SCORE_DELTA = 10;
const GEMINI_BLEND = 0.2;
const scoreCache = new Map<string, Promise<ScoreResult>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isScoreResponse(value: unknown): value is ArchitectureScoreResponse {
  if (!isRecord(value) || !isRecord(value["pillars"])) return false;
  const pillars = value["pillars"];
  return (
    Object.keys(pillars).length === PILLARS.length &&
    PILLARS.every((pillar) => {
      const score = pillars[pillar];
      return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 100;
    })
  );
}

function scoreHashInput(graph: ArchGraph, context: ProjectContext) {
  return JSON.stringify({
    context: {
      cloud: context.cloud,
      pattern: context.pattern,
      scale: context.scale,
      industry: context.industry,
      priority: context.priority,
      traffic: context.traffic,
      availability: context.availability,
      consistency: context.consistency,
      latency: context.latency,
    },
    graph: {
      nodes: [...graph.nodes]
        .map((node) => ({ ...node, caps: [...node.caps].sort() }))
        .sort((left, right) => left.id.localeCompare(right.id)),
      edges: [...graph.edges].sort((left, right) => left.id.localeCompare(right.id)),
    },
  });
}

async function hashGraph(graph: ArchGraph, context: ProjectContext): Promise<string> {
  const bytes = new TextEncoder().encode(scoreHashInput(graph, context));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function blendScore(
  deterministic: ScoreResult,
  gemini: ArchitectureScoreResponse,
  hardFailPillars: Pillar[],
): ScoreResult {
  const hardFails = new Set(hardFailPillars);
  const pillars = { ...deterministic.pillars };
  const pillarSources = { ...deterministic.pillarSources };

  for (const pillar of PILLARS) {
    if (hardFails.has(pillar)) continue;
    const baseline = deterministic.pillars[pillar];
    const blended = Math.round(
      baseline * (1 - GEMINI_BLEND) + gemini.pillars[pillar] * GEMINI_BLEND,
    );
    pillars[pillar] = Math.max(
      Math.max(0, baseline - MAX_GEMINI_SCORE_DELTA),
      Math.min(Math.min(100, baseline + MAX_GEMINI_SCORE_DELTA), blended),
    );
    pillarSources[pillar] = "hybrid";
  }

  const averageDelta =
    PILLARS.reduce((sum, pillar) => sum + pillars[pillar] - deterministic.pillars[pillar], 0) /
    PILLARS.length;
  const total = Math.max(0, Math.min(100, Math.round(deterministic.total + averageDelta)));
  const usedGemini = PILLARS.some((pillar) => pillarSources[pillar] === "hybrid");

  return {
    pillars,
    total,
    source: usedGemini ? "hybrid" : "rules",
    pillarSources,
  };
}

async function generateScoreFallback(
  graph: ArchGraph,
  context: ProjectContext,
  analysis: AnalysisResult,
): Promise<ScoreResult> {
  const response = await fetch(`${API_URL}/api/ai/chat`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "score",
      graph: { ...graph, provider: context.cloud },
      context: {
        name: context.name,
        cloud: context.cloud,
        pattern: context.pattern,
        scale: context.scale,
        industry: context.industry,
        priority: context.priority,
        traffic: context.traffic,
        availability: context.availability,
        consistency: context.consistency,
        latency: context.latency,
      },
      baseline: {
        pillars: analysis.score.pillars,
        total: analysis.score.total,
        hardFailPillars: analysis.hardFailPillars,
        unmappedServices: analysis.unmappedServices,
      },
    }),
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data["message"] === "string"
        ? data["message"]
        : `Gemini scoring failed (${response.status}).`;
    throw new Error(message);
  }
  if (!isScoreResponse(data)) {
    throw new Error("Gemini returned invalid pillar scores. The deterministic score was kept.");
  }

  return blendScore(analysis.score, data, analysis.hardFailPillars);
}

export async function requestArchitectureScoreFallback(
  graph: ArchGraph,
  context: ProjectContext,
  analysis: AnalysisResult,
): Promise<ScoreResult> {
  if (!analysis.scoreFallbackNeeded) return analysis.score;

  const hash = await hashGraph(graph, context);
  const cached = scoreCache.get(hash);
  if (cached) return cached;

  const request = generateScoreFallback(graph, context, analysis);
  scoreCache.set(hash, request);
  if (scoreCache.size > 64) {
    const oldestHash = scoreCache.keys().next().value;
    if (oldestHash) scoreCache.delete(oldestHash);
  }

  try {
    return await request;
  } catch (error) {
    if (scoreCache.get(hash) === request) scoreCache.delete(hash);
    throw error;
  }
}
