import type { AnalysisResult, ArchGraph, ProjectContext } from "./ruleEngine";
import {
  detectGeneralIntent,
  OWNER_ANSWER,
  WEBSITE_PURPOSE,
  type AiReviewerMessage,
  type AiReviewerRichAnswer,
} from "./aiReviewer";
import { API_URL } from "./api";

interface StreamEvent {
  type?: "delta" | "done" | "error";
  text?: string;
  message?: string;
}

export function stripMarkdownBoldMarkers(text: string): string {
  return text.replace(/\*\*/g, "");
}

export async function streamAiReviewerResponse(
  messages: AiReviewerMessage[],
  context: ProjectContext,
  analysis: AnalysisResult | null,
  graph: ArchGraph,
  onDelta: (delta: string) => void,
): Promise<AiReviewerRichAnswer | null> {
  const latestMessage = messages[messages.length - 1];
  const generalIntent =
    latestMessage?.role === "user" ? detectGeneralIntent(latestMessage.text) : null;
  if (generalIntent === "creator") {
    return OWNER_ANSWER;
  }
  if (generalIntent === "purpose") {
    onDelta(WEBSITE_PURPOSE);
    return null;
  }

  const response = await fetch(`${API_URL}/api/ai/chat`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: messages.slice(-16), context, analysis, graph }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(data?.message || `AI request failed (${response.status}).`);
  }
  if (!response.body) throw new Error("The AI service returned no response stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedText = false;
  let completed = false;

  const consumeLine = (line: string) => {
    if (!line.trim()) return;
    let event: StreamEvent;
    try {
      event = JSON.parse(line) as StreamEvent;
    } catch {
      throw new Error("The AI service returned an invalid response.");
    }

    if (event.type === "delta" && typeof event.text === "string") {
      receivedText = receivedText || event.text.length > 0;
      onDelta(event.text);
    } else if (event.type === "error") {
      throw new Error(event.message || "The AI response was interrupted. Please try again.");
    } else if (event.type === "done") {
      completed = true;
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        consumeLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
      if (done) break;
    }
    if (buffer.trim()) consumeLine(buffer);
  } finally {
    reader.releaseLock();
  }

  if (!completed) throw new Error("The AI response ended unexpectedly. Please try again.");
  if (!receivedText) throw new Error("The AI service returned an empty response. Please try again.");
  return null;
}
