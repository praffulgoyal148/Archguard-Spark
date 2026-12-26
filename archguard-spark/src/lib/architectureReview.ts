import type { CloudId } from "./catalog";
import type { ArchGraph, ProjectContext } from "./ruleEngine";
import { API_URL } from "./api";

export type ReviewSeverity = "critical" | "high" | "medium" | "low";

export interface ArchitectureReviewResponse {
  strengths: string[];
  issues: Array<{
    severity: ReviewSeverity;
    title: string;
    description: string;
  }>;
  fixes: Array<{
    issue: string;
    recommendation: string;
    priority: ReviewSeverity;
  }>;
}

export interface ArchitectureReviewPayload {
  graph: ArchGraph & {
    provider: CloudId;
    boundaries: Array<{ id: string; kind: string; label: string }>;
  };
  context: Omit<ProjectContext, "workspaceId">;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSeverity(value: unknown): value is ReviewSeverity {
  return value === "critical" || value === "high" || value === "medium" || value === "low";
}

function isReviewResponse(value: unknown): value is ArchitectureReviewResponse {
  const strengths = isRecord(value) ? value["strengths"] : undefined;
  const issues = isRecord(value) ? value["issues"] : undefined;
  const fixes = isRecord(value) ? value["fixes"] : undefined;
  if (
    !isRecord(value) ||
    !Array.isArray(strengths) ||
    !Array.isArray(issues) ||
    !Array.isArray(fixes)
  ) {
    return false;
  }

  return (
    strengths.every((strength) => typeof strength === "string") &&
    issues.every(
      (issue) =>
        isRecord(issue) &&
        isSeverity(issue["severity"]) &&
        typeof issue["title"] === "string" &&
        typeof issue["description"] === "string",
    ) &&
    fixes.every(
      (fix) =>
        isRecord(fix) &&
        typeof fix["issue"] === "string" &&
        typeof fix["recommendation"] === "string" &&
        isSeverity(fix["priority"]),
    )
  );
}

export async function requestArchitectureReview(
  payload: ArchitectureReviewPayload,
): Promise<ArchitectureReviewResponse> {
  const response = await fetch(`${API_URL}/api/review`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data["message"] === "string"
        ? data["message"]
        : `Architecture review failed (${response.status}).`;
    throw new Error(message);
  }

  if (!isReviewResponse(data)) {
    throw new Error("The AI service returned an invalid architecture review. Please retry.");
  }

  return data;
}
