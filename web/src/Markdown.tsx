// Shows a card's text: paragraphs, lists, **bold**, `code` and ``` blocks. It builds React
// elements, never HTML strings, so nothing in an imported deck can run as a script.
import type { ReactElement, ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((part, i) => {
    if (part.startsWith("`") && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part;
  });
}

function block(text: string, key: number): ReactElement | null {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length === 0) return null;
  for (const [marker, Tag] of [
    [/^[-*] /, "ul"],
    [/^\d+\. /, "ol"],
  ] as const) {
    if (lines.every((l) => marker.test(l))) {
      return (
        <Tag key={key}>
          {lines.map((l, i) => (
            <li key={i}>{inline(l.replace(marker, ""))}</li>
          ))}
        </Tag>
      );
    }
  }
  return (
    <p key={key}>
      {lines.map((l, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {inline(l)}
        </span>
      ))}
    </p>
  );
}

export function Markdown({ text }: { text: string }) {
  const parts = text.split(/```[^\n]*\n([\s\S]*?)```/g); // odd positions are code blocks
  return (
    <div className="md">
      {parts.flatMap((part, i) =>
        i % 2
          ? [<pre key={i}>{part.trimEnd()}</pre>]
          : part.split(/\n\s*\n/).map((b, j) => block(b, i * 1000 + j)),
      )}
    </div>
  );
}
