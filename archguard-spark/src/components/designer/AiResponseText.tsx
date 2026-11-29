import type { ReactNode } from "react";
import { stripMarkdownBoldMarkers } from "@/lib/aiChat";

const LINK_PATTERN = /\[([^\]]+)\]\((https:\/\/(?:www\.)?linkedin\.com\/in\/[^)\s]+)\)/g;

export function AiResponseText({ text }: { text: string }) {
  const cleanText = stripMarkdownBoldMarkers(text);
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let linkIndex = 0;

  for (const match of cleanText.matchAll(LINK_PATTERN)) {
    const [markdown, label, href] = match;
    const index = match.index ?? 0;
    parts.push(cleanText.slice(lastIndex, index));
    parts.push(
      <a
        key={`linkedin-${linkIndex++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2 hover:text-primary/80"
      >
        {label}
      </a>,
    );
    lastIndex = index + markdown.length;
  }

  parts.push(cleanText.slice(lastIndex));
  return <>{parts}</>;
}
