import { looksLikeRichHtml, sanitizeRichHtml, withThemeInk } from "./rich-text-sanitize";
import "./rich-text.css";

type Block = { type: "heading" | "list" | "paragraph"; lines: string[] };

export function JobDescription({ body, lang }: { body: string; lang: string }) {
  if (looksLikeRichHtml(body)) {
    const safeHtml = withThemeInk(sanitizeRichHtml(body));
    return (
      <div
        className="job-description job-description-rich"
        lang={lang}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  const blocks: Block[] = [];
  let previous: Block | undefined;

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      previous = undefined;
      continue;
    }
    const heading = /^##\s+(.+)$/.exec(line);
    const bullet = /^[-•]\s+(.+)$/.exec(line);
    const type = heading ? "heading" : bullet ? "list" : "paragraph";
    const content = heading?.[1] ?? bullet?.[1] ?? line;
    if (previous?.type === type && type !== "heading") {
      previous.lines.push(content);
    } else {
      previous = { type, lines: [content] };
      blocks.push(previous);
    }
  }

  return (
    <div className="job-description" lang={lang}>
      {blocks.map(({ type, lines }, index) => {
        if (type === "heading") return <h3 key={index}>{lines[0]}</h3>;
        if (type === "list") return <ul key={index}>{lines.map((line, position) => <li key={position}>{line}</li>)}</ul>;
        return <p key={index}>{lines.join("\n")}</p>;
      })}
    </div>
  );
}
