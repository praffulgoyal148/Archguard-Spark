import type { ReactNode } from "react";
import { stripMarkdownBoldMarkers } from "@/lib/aiChat";
import type { AiReviewerLink } from "@/lib/aiReviewer";

const LINK_PATTERN = /\[([^\]]+)\]\((https:\/\/(?:www\.)?linkedin\.com\/in\/[^)\s]+)\)/g;

export function AiResponseText({ text, links }: { text: string; links?: AiReviewerLink[] }) {
  const cleanText = stripMarkdownBoldMarkers(text);
  const parts: ReactNode[] = [];

  if (links?.length) {
    let lastIndex = 0;
    for (const [linkIndex, link] of links.entries()) {
      const index = cleanText.indexOf(link.name, lastIndex);
      if (index === -1) continue;
      parts.push(cleanText.slice(lastIndex, index));
      parts.push(
        <a
          key={`structured-linkedin-${linkIndex}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0f766e] underline underline-offset-2 hover:opacity-80"
        >
          {link.name}
        </a>,
      );
      lastIndex = index + link.name.length;
    }
    parts.push(cleanText.slice(lastIndex));
    return <>{parts}</>;
  }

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
