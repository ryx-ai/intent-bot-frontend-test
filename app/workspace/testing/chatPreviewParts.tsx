// Small icons and the markdown formatter used by the chat preview.

import React from "react";

// Star Icon component matching screenshots (Declared outside render)
export function StarIcon({ color }: { color: string }) {
  return (
    <div
      style={{
        width: 28,
        height: 28,
        borderRadius: "50%",
        backgroundColor: color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#ffffff",
        flexShrink: 0,
        boxShadow: `0 2px 6px ${color}40`,
      }}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    </div>
  );
}

// Send Plane Icon (Declared outside render)
export function SendIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ marginLeft: -2, marginTop: 1 }}
    >
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

// Format basic markdown safely without external libraries
export function formatSimpleMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];

  // Strip action tags if any
  const cleaned = text
    .replace(/\[\s*(IMAGE|ACTION|ANALYTICS|FOLLOWUP)(:[^\]]*)?\]?/gi, "")
    .trim();

  const lines = cleaned.split("\n");
  const nodes: React.ReactNode[] = [];

  lines.forEach((line, lineIdx) => {
    if (!line.trim()) {
      nodes.push(<div key={`spacer-${lineIdx}`} style={{ height: "0.5rem" }} />);
      return;
    }

    // Process bold (**bold**) and inline code (`code`) and markdown links
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*.*?\*\*|`.*?`|\[.*?\]\(.*?\))/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.substring(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith("**") && token.endsWith("**")) {
        parts.push(
          <strong key={`b-${match.index}`} style={{ fontWeight: 700 }}>
            {token.slice(2, -2)}
          </strong>,
        );
      } else if (token.startsWith("`") && token.endsWith("`")) {
        parts.push(
          <code
            key={`c-${match.index}`}
            style={{
              backgroundColor: "rgba(0,0,0,0.06)",
              padding: "2px 5px",
              borderRadius: 4,
              fontFamily: "monospace",
              fontSize: "0.85em",
            }}
          >
            {token.slice(1, -1)}
          </code>,
        );
      } else if (token.startsWith("[") && token.includes("](") && token.endsWith(")")) {
        const linkMatch = token.match(/\[(.*?)\]\((.*?)\)/);
        if (linkMatch) {
          parts.push(
            <a
              key={`a-${match.index}`}
              href={linkMatch[2]}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "#FF4D00",
                textDecoration: "underline",
                fontWeight: 600,
              }}
            >
              {linkMatch[1]}
            </a>,
          );
        } else {
          parts.push(token);
        }
      }
      lastIndex = match.index + token.length;
    }

    if (lastIndex < line.length) {
      parts.push(line.substring(lastIndex));
    }

    const isBullet = line.trim().startsWith("• ") || line.trim().startsWith("- ");

    nodes.push(
      <p
        key={`line-${lineIdx}`}
        style={{
          margin: 0,
          marginBottom: lineIdx < lines.length - 1 ? 6 : 0,
          lineHeight: 1.6,
          paddingLeft: isBullet ? 14 : 0,
          textIndent: isBullet ? -14 : 0,
        }}
      >
        {parts}
      </p>,
    );
  });

  return nodes;
}
