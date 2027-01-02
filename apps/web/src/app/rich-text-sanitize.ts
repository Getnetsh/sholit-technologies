/**
 * Defense-in-depth rich-text HTML sanitizer & legacy markdown converter.
 * Works identically during Next.js SSR and in browser client components.
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s",
  "span", "div", "ul", "ol", "li", "blockquote", "hr", "a",
]);

const VOID_TAGS = new Set(["br", "hr"]);

const DROP_CONTENT_TAGS = new Set([
  "script", "style", "iframe", "object", "embed", "applet",
  "svg", "math", "form", "input", "textarea", "button", "select", "option",
  "meta", "link", "head", "title", "noscript",
]);

const RICH_HTML_TAG_RE = /<\s*\/?\s*(?:p|br|h[2-4]|strong|b|em|i|u|s|span|div|ul|ol|li|blockquote|hr|a)\b/i;

const COLOR_RE = /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|transparent)$/i;
const FONT_FAMILY_RE = /^[A-Za-z0-9 ,"'._-]{1,180}$/;
const FONT_SIZE_RE = /^(\d+(?:\.\d+)?)(px|rem|em|%)$/i;
const LINE_HEIGHT_RE = /^(\d+(?:\.\d+)?)(px|em|rem|%)?$/i;
const SPACING_RE = /^(?:0|(\d+(?:\.\d+)?)(px|rem|em))$/i;

const ALLOWED_FONT_WEIGHTS = new Set(["normal", "bold", "400", "500", "600", "700", "800"]);
const ALLOWED_FONT_STYLES = new Set(["normal", "italic"]);
const ALLOWED_TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);
const ALLOWED_TEXT_DECORATION = new Set(["none", "underline", "line-through", "underline line-through"]);

export function looksLikeRichHtml(value: string): boolean {
  return Boolean(value && RICH_HTML_TAG_RE.test(value));
}

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function decodeHtmlAttr(value: string): string {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function sanitizeHref(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > 500 || /\s/.test(cleaned)) return null;
  const lower = cleaned.toLowerCase();
  if (lower.startsWith("https://") || lower.startsWith("mailto:")) return cleaned;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//") && !cleaned.includes("..")) return cleaned;
  return null;
}

function sanitizeCssDeclaration(prop: string, rawVal: string): string | null {
  const name = prop.trim().toLowerCase();
  const val = rawVal.trim().replace(/\s+/g, " ");
  const lower = val.toLowerCase();
  if (!val || lower.includes("url(") || lower.includes("expression(") || lower.includes("@import") || lower.includes("\\") || lower.includes("javascript:")) {
    return null;
  }

  if (name === "font-family") {
    return FONT_FAMILY_RE.test(val) ? `font-family: ${val}` : null;
  }
  if (name === "font-size") {
    const match = FONT_SIZE_RE.exec(val);
    if (!match) return null;
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    const bounds: Record<string, [number, number]> = {
      px: [10, 42],
      rem: [0.7, 2.75],
      em: [0.7, 2.75],
      "%": [70, 260],
    };
    const [min, max] = bounds[unit] ?? [0, 0];
    return amount >= min && amount <= max ? `font-size: ${match[1]}${unit}` : null;
  }
  if (name === "font-weight") {
    return ALLOWED_FONT_WEIGHTS.has(lower) ? `font-weight: ${lower}` : null;
  }
  if (name === "font-style") {
    return ALLOWED_FONT_STYLES.has(lower) ? `font-style: ${lower}` : null;
  }
  if (name === "text-decoration") {
    return ALLOWED_TEXT_DECORATION.has(lower) ? `text-decoration: ${lower}` : null;
  }
  if (name === "color" || name === "background-color") {
    return COLOR_RE.test(val) ? `${name}: ${val}` : null;
  }
  if (name === "text-align") {
    return ALLOWED_TEXT_ALIGN.has(lower) ? `text-align: ${lower}` : null;
  }
  if (name === "line-height") {
    const match = LINE_HEIGHT_RE.exec(val);
    if (!match) return null;
    const amount = Number(match[1]);
    const unit = (match[2] ?? "").toLowerCase();
    if (!unit && amount >= 1.0 && amount <= 3.0) return `line-height: ${match[1]}`;
    if (unit === "px" && amount >= 14 && amount <= 64) return `line-height: ${match[1]}px`;
    if ((unit === "em" || unit === "rem") && amount >= 1.0 && amount <= 3.0) return `line-height: ${match[1]}${unit}`;
    if (unit === "%" && amount >= 100 && amount <= 300) return `line-height: ${match[1]}%`;
    return null;
  }
  if (name === "margin-top" || name === "margin-bottom" || name === "padding-left") {
    if (val === "0") return `${name}: 0`;
    const match = SPACING_RE.exec(val);
    if (!match || !match[1]) return null;
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    if ((unit === "px" && amount >= 0 && amount <= 56) || ((unit === "rem" || unit === "em") && amount >= 0 && amount <= 3.5)) {
      return `${name}: ${match[1]}${unit}`;
    }
    return null;
  }
  return null;
}

export function sanitizeInlineStyle(rawStyle: string): string {
  const declarations: string[] = [];
  const seen = new Map<string, number>();
  for (const part of rawStyle.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const cleaned = sanitizeCssDeclaration(part.slice(0, colon), part.slice(colon + 1));
    if (!cleaned) continue;
    const key = cleaned.slice(0, cleaned.indexOf(":"));
    const existing = seen.get(key);
    if (existing !== undefined) {
      declarations[existing] = cleaned;
    } else {
      seen.set(key, declarations.length);
      declarations.push(cleaned);
    }
  }
  return declarations.join("; ");
}

function parseAttributes(rawAttrs: string): Map<string, string> {
  const map = new Map<string, string>();
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(rawAttrs)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    map.set(key, decodeHtmlAttr(val));
  }
  return map;
}

export function sanitizeRichHtml(raw: string): string {
  if (!raw) return "";
  // Remove HTML comments first.
  const withoutComments = raw.replace(/<!--[\s\S]*?-->/g, "");
  const tokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)/g;
  const out: string[] = [];
  const stack: string[] = [];
  let dropDepth = 0;

  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(withoutComments)) !== null) {
    const textChunk = match[4];
    if (textChunk !== undefined) {
      if (dropDepth === 0) out.push(textChunk);
      continue;
    }

    const isClose = match[1] === "/";
    let tag = match[2].toLowerCase();
    const rawAttrs = match[3] ?? "";

    if (DROP_CONTENT_TAGS.has(tag)) {
      if (isClose) {
        dropDepth = Math.max(0, dropDepth - 1);
      } else if (!rawAttrs.trim().endsWith("/")) {
        dropDepth += 1;
      }
      continue;
    }
    if (dropDepth > 0) continue;

    if (tag === "h1") tag = "h2";
    if (tag === "h5" || tag === "h6") tag = "h4";
    if (!ALLOWED_TAGS.has(tag)) continue;

    if (isClose) {
      if (!VOID_TAGS.has(tag) && stack.includes(tag)) {
        while (stack.length > 0) {
          const popped = stack.pop()!;
          out.push(`</${popped}>`);
          if (popped === tag) break;
        }
      }
      continue;
    }

    const attrs = parseAttributes(rawAttrs);
    const safeAttrs: string[] = [];

    const rawStyle = attrs.get("style");
    if (rawStyle) {
      const cleanedStyle = sanitizeInlineStyle(rawStyle);
      if (cleanedStyle) safeAttrs.push(`style="${escapeAttr(cleanedStyle)}"`);
    }

    const dir = attrs.get("dir")?.trim().toLowerCase();
    if (dir === "ltr" || dir === "rtl") {
      safeAttrs.push(`dir="${dir}"`);
    }

    if (tag === "a") {
      const href = attrs.get("href");
      const safe = href ? sanitizeHref(href) : null;
      if (safe) {
        safeAttrs.push(`href="${escapeAttr(safe)}"`);
        if (safe.toLowerCase().startsWith("https://")) {
          safeAttrs.push('target="_blank"');
          safeAttrs.push('rel="noopener noreferrer"');
        }
      }
    }

    const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
    out.push(`<${tag}${attrStr}>`);
    if (!VOID_TAGS.has(tag) && !rawAttrs.trim().endsWith("/")) {
      stack.push(tag);
    }
  }

  while (stack.length > 0) {
    out.push(`</${stack.pop()!}>`);
  }

  return out.join("").trim();
}

/**
 * Mirror authored inline text colours into --rt-ink so rich-text.css can adapt them to the dark theme.
 * Display only: pass it sanitized HTML. The sanitizer drops the property, so it is never stored.
 */
export function withThemeInk(safeHtml: string): string {
  return safeHtml.replace(/(<[a-z][a-z0-9]* style=")([^"]*)"/g, (tag, open: string, style: string) => {
    const color = /(?:^|;\s*)color:\s*([^;]+)/.exec(style)?.[1];
    return color ? `${open}${style}; --rt-ink: ${color}"` : tag;
  });
}

/** Convert legacy markdown-style job descriptions (## Heading, - bullet) into clean HTML for the WYSIWYG editor. */
export function legacyJobTextToHtml(raw: string): string {
  if (!raw || !raw.trim()) return "";
  if (looksLikeRichHtml(raw)) return sanitizeRichHtml(raw);

  const blocks: { type: "heading" | "list" | "paragraph"; lines: string[] }[] = [];
  let previous: { type: "heading" | "list" | "paragraph"; lines: string[] } | undefined;

  for (const rawLine of raw.split(/\r?\n/)) {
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

  return blocks
    .map(({ type, lines }) => {
      if (type === "heading") return `<h3>${escapeHtml(lines[0])}</h3>`;
      if (type === "list") return `<ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>`;
      return `<p>${lines.map(escapeHtml).join("<br>")}</p>`;
    })
    .join("");
}
