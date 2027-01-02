"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ClipboardEvent, MouseEvent } from "react";
import { legacyJobTextToHtml, sanitizeRichHtml, withThemeInk } from "../../rich-text-sanitize";
import "../../rich-text.css";
import "./rich-text-editor.css";

const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: "Default font", value: "" },
  {
    label: "Amharic / Ethiopic Sans",
    value: '"Noto Sans Ethiopic", "Kefa", "Nyala", "Abyssinica SIL", "Ebrima", sans-serif',
  },
  {
    label: "Amharic / Ethiopic Serif",
    value: '"Abyssinica SIL", "Nyala", "Noto Serif Ethiopic", Georgia, serif',
  },
  { label: "Clean Sans (Inter / Segoe)", value: 'Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
  { label: "Classic Serif (Georgia)", value: 'Georgia, "Times New Roman", serif' },
  { label: "Monospace", value: 'ui-monospace, Menlo, Consolas, monospace' },
];

const FONT_SIZES = [
  { label: "Small (13px)", value: "13px" },
  { label: "Normal (15px)", value: "15px" },
  { label: "Medium (17px)", value: "17px" },
  { label: "Large (20px)", value: "20px" },
  { label: "XL (24px)", value: "24px" },
  { label: "Display (28px)", value: "28px" },
];

const LINE_SPACINGS = [
  { label: "Compact (1.4)", value: "1.4" },
  { label: "Normal (1.65)", value: "1.65" },
  { label: "Relaxed (1.85)", value: "1.85" },
  { label: "Spacious (2.15)", value: "2.15" },
];

const PARAGRAPH_SPACINGS = [
  { label: "Tight (6px)", value: "6px" },
  { label: "Standard (12px)", value: "12px" },
  { label: "Loose (20px)", value: "20px" },
];

const LEGACY_FONT_SIZE_MAP: Record<string, string> = {
  "1": "12px",
  "2": "13px",
  "3": "15px",
  "4": "17px",
  "5": "20px",
  "6": "24px",
  "7": "28px",
};

const MAX_HTML_LENGTH = 50000;

/** Convert legacy <font> tags emitted by execCommand into clean inline-styled <span> elements. */
function normalizeEditorDom(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  const fonts = Array.from(clone.querySelectorAll("font"));
  for (const fontEl of fonts) {
    const span = document.createElement("span");
    const face = fontEl.getAttribute("face");
    const color = fontEl.getAttribute("color");
    const size = fontEl.getAttribute("size");
    if (face) span.style.fontFamily = face;
    if (color) span.style.color = color;
    if (size && LEGACY_FONT_SIZE_MAP[size]) span.style.fontSize = LEGACY_FONT_SIZE_MAP[size];
    while (fontEl.firstChild) {
      span.appendChild(fontEl.firstChild);
    }
    fontEl.replaceWith(span);
  }
  return sanitizeRichHtml(clone.innerHTML);
}

/** Keep --rt-ink in step with inline text colours so the editing surface adapts to the dark theme. */
function syncThemeInk(root: HTMLElement) {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>("[style]"))) {
    const color = el.style.color;
    if (color === el.style.getPropertyValue("--rt-ink")) continue;
    if (color) el.style.setProperty("--rt-ink", color);
    else el.style.removeProperty("--rt-ink");
  }
}

function closestBlock(node: Node | null, boundary: HTMLElement): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== boundary) {
    if (
      current instanceof HTMLElement &&
      ["P", "DIV", "H2", "H3", "H4", "LI", "BLOCKQUOTE"].includes(current.tagName)
    ) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}

export default function RichTextEditor({
  name,
  label,
  defaultValue = "",
  lang = "en",
  required = false,
  placeholder,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  lang?: "en" | "am";
  required?: boolean;
  placeholder?: string;
}) {
  const uid = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const initialHtml = legacyJobTextToHtml(defaultValue);
  const [htmlValue, setHtmlValue] = useState<string>(initialHtml);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [textColor, setTextColor] = useState("#182b3d");
  const [highlightColor, setHighlightColor] = useState("#fef08a");
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
  });

  useEffect(() => {
    if (editorRef.current && mode === "edit") {
      editorRef.current.innerHTML = withThemeInk(htmlValue);
    }
    // Sync DOM when mounting or returning from preview mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  function refreshActiveState() {
    try {
      setActiveFormats({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        ul: document.queryCommandState("insertUnorderedList"),
        ol: document.queryCommandState("insertOrderedList"),
      });
    } catch {
      // Ignore browser quirks when selection is outside the editor.
    }
  }

  function syncFromEditor() {
    const el = editorRef.current;
    if (!el) return;
    const plain = (el.textContent ?? "").trim();
    if (!plain) {
      setHtmlValue("");
    } else {
      setHtmlValue(normalizeEditorDom(el));
    }
    syncThemeInk(el);
    refreshActiveState();
  }

  function runCommand(command: string, value?: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      // Optional in some browsers.
    }
    document.execCommand(command, false, value);
    syncFromEditor();
  }

  function applyFontSize(sizePx: string) {
    const el = editorRef.current;
    if (!el || !sizePx) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    if (range.collapsed) {
      const block = closestBlock(range.startContainer, el);
      if (block) {
        block.style.fontSize = sizePx;
      } else {
        el.style.fontSize = sizePx;
      }
      syncFromEditor();
      return;
    }

    // Use sentinel font size 7 via execCommand, then convert to exact px inline style so multi-node selections work reliably.
    document.execCommand("fontSize", false, "7");
    const markers = Array.from(el.querySelectorAll('font[size="7"]'));
    for (const fontNode of markers) {
      const span = document.createElement("span");
      span.style.fontSize = sizePx;
      while (fontNode.firstChild) {
        span.appendChild(fontNode.firstChild);
      }
      fontNode.replaceWith(span);
    }
    syncFromEditor();
  }

  function applyFontFamily(family: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      return;
    }
    const range = sel.getRangeAt(0);
    if (range.collapsed) {
      const block = closestBlock(range.startContainer, el);
      if (block) {
        block.style.fontFamily = family;
      }
      syncFromEditor();
      return;
    }
    if (!family) {
      runCommand("removeFormat");
      return;
    }
    runCommand("fontName", family);
  }

  function applyBlockStyle(property: "lineHeight" | "marginBottom", value: string) {
    const el = editorRef.current;
    if (!el || !value) return;
    el.focus();
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (range && el.contains(range.commonAncestorContainer)) {
      const blocks = Array.from(el.querySelectorAll<HTMLElement>("p, div, h2, h3, h4, li, blockquote")).filter(
        (block) => range.intersectsNode(block),
      );
      if (blocks.length > 0) {
        for (const block of blocks) {
          block.style[property] = value;
        }
        syncFromEditor();
        return;
      }
      const single = closestBlock(range.startContainer, el);
      if (single) {
        single.style[property] = value;
        syncFromEditor();
        return;
      }
    }
    // Apply to all top-level blocks if no specific block is selected.
    const allBlocks = Array.from(el.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
    if (allBlocks.length > 0) {
      for (const block of allBlocks) {
        block.style[property] = value;
      }
    } else if (el.textContent?.trim()) {
      const p = document.createElement("p");
      p.style[property] = value;
      p.textContent = el.textContent;
      el.innerHTML = "";
      el.appendChild(p);
    }
    syncFromEditor();
  }

  function applyBlockTag(tag: string) {
    if (!tag) return;
    runCommand("formatBlock", `<${tag}>`);
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const plain = event.clipboardData.getData("text/plain");
    if (html) {
      const cleaned = sanitizeRichHtml(html);
      if (cleaned) {
        document.execCommand("insertHTML", false, cleaned);
        syncFromEditor();
        return;
      }
    }
    if (plain) {
      document.execCommand("insertText", false, plain);
      syncFromEditor();
    }
  }

  function keepFocus(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
  }

  const labelId = `${uid}-label`;
  const hasVisibleText = htmlValue.replace(/<[^>]+>/g, "").trim().length > 0;
  const overLimit = htmlValue.length > MAX_HTML_LENGTH;

  return (
    <div className="rte-field" lang={lang}>
      <div className="rte-field-header">
        <span id={labelId} className="rte-field-label">
          {label} {required && <em aria-hidden="true">*</em>}
        </span>
        <div className="rte-mode-tabs" role="tablist" aria-label={`${label} mode`}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "edit"}
            onClick={() => setMode("edit")}
          >
            Editor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "preview"}
            onClick={() => setMode("preview")}
          >
            Public preview
          </button>
        </div>
      </div>

      <input type="hidden" name={name} value={htmlValue} />
      {required && (
        <input
          className="rte-required-proxy"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={hasVisibleText ? "ok" : ""}
          onChange={() => undefined}
        />
      )}

      {mode === "edit" ? (
        <div className={`rte-shell${overLimit ? " is-over-limit" : ""}`}>
          <div className="rte-toolbar" role="toolbar" aria-label={`${label} formatting toolbar`}>
            {/* Headings & block */}
            <div className="rte-tool-group">
              <select
                aria-label="Heading or paragraph style"
                defaultValue=""
                onChange={(e) => {
                  applyBlockTag(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Heading</option>
                <option value="p">Paragraph</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="h4">Heading 4</option>
                <option value="blockquote">Quote</option>
              </select>

              <select
                aria-label="Font family"
                defaultValue=""
                onChange={(e) => {
                  applyFontFamily(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Font family</option>
                {FONT_FAMILIES.map((font) => (
                  <option key={font.label} value={font.value}>
                    {font.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Font size"
                defaultValue=""
                onChange={(e) => {
                  applyFontSize(e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Size</option>
                {FONT_SIZES.map((size) => (
                  <option key={size.value} value={size.value}>
                    {size.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Inline weight & decoration */}
            <div className="rte-tool-group">
              <button
                type="button"
                title="Bold"
                aria-label="Bold"
                aria-pressed={activeFormats.bold}
                onMouseDown={keepFocus}
                onClick={() => runCommand("bold")}
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                title="Italic"
                aria-label="Italic"
                aria-pressed={activeFormats.italic}
                onMouseDown={keepFocus}
                onClick={() => runCommand("italic")}
              >
                <em>I</em>
              </button>
              <button
                type="button"
                title="Underline"
                aria-label="Underline"
                aria-pressed={activeFormats.underline}
                onMouseDown={keepFocus}
                onClick={() => runCommand("underline")}
              >
                <u>U</u>
              </button>
              <button
                type="button"
                title="Strikethrough"
                aria-label="Strikethrough"
                onMouseDown={keepFocus}
                onClick={() => runCommand("strikeThrough")}
              >
                <s>S</s>
              </button>
            </div>

            {/* Text color & Highlight */}
            <div className="rte-tool-group">
              <label className="rte-color-tool" title="Text color">
                <span>A</span>
                <input
                  type="color"
                  aria-label="Text color"
                  value={textColor}
                  onChange={(e) => {
                    setTextColor(e.target.value);
                    runCommand("foreColor", e.target.value);
                  }}
                />
              </label>
              <label className="rte-color-tool is-highlight" title="Highlight color">
                <span>Bg</span>
                <input
                  type="color"
                  aria-label="Highlight color"
                  value={highlightColor}
                  onChange={(e) => {
                    setHighlightColor(e.target.value);
                    runCommand("hiliteColor", e.target.value);
                  }}
                />
              </label>
              <button
                type="button"
                title="Clear highlight"
                aria-label="Clear highlight"
                onMouseDown={keepFocus}
                onClick={() => runCommand("hiliteColor", "transparent")}
              >
                No bg
              </button>
            </div>

            {/* Lists */}
            <div className="rte-tool-group">
              <button
                type="button"
                title="Bullet list"
                aria-label="Bullet list"
                aria-pressed={activeFormats.ul}
                onMouseDown={keepFocus}
                onClick={() => runCommand("insertUnorderedList")}
              >
                • List
              </button>
              <button
                type="button"
                title="Numbered list"
                aria-label="Numbered list"
                aria-pressed={activeFormats.ol}
                onMouseDown={keepFocus}
                onClick={() => runCommand("insertOrderedList")}
              >
                1. List
              </button>
            </div>

            {/* Alignment */}
            <div className="rte-tool-group">
              <button type="button" title="Align left" aria-label="Align left" onMouseDown={keepFocus} onClick={() => runCommand("justifyLeft")}>
                Left
              </button>
              <button type="button" title="Align center" aria-label="Align center" onMouseDown={keepFocus} onClick={() => runCommand("justifyCenter")}>
                Center
              </button>
              <button type="button" title="Align right" aria-label="Align right" onMouseDown={keepFocus} onClick={() => runCommand("justifyRight")}>
                Right
              </button>
              <button type="button" title="Justify" aria-label="Justify" onMouseDown={keepFocus} onClick={() => runCommand("justifyFull")}>
                Justify
              </button>
            </div>

            {/* Spacing & Utilities */}
            <div className="rte-tool-group">
              <select
                aria-label="Line spacing"
                defaultValue=""
                onChange={(e) => {
                  applyBlockStyle("lineHeight", e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Line spacing</option>
                {LINE_SPACINGS.map((sp) => (
                  <option key={sp.value} value={sp.value}>
                    {sp.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Paragraph spacing"
                defaultValue=""
                onChange={(e) => {
                  applyBlockStyle("marginBottom", e.target.value);
                  e.target.value = "";
                }}
              >
                <option value="" disabled>Para gap</option>
                {PARAGRAPH_SPACINGS.map((sp) => (
                  <option key={sp.value} value={sp.value}>
                    {sp.label}
                  </option>
                ))}
              </select>

              <button type="button" title="Clear formatting" aria-label="Clear formatting" onMouseDown={keepFocus} onClick={() => runCommand("removeFormat")}>
                Clear
              </button>
              <button type="button" title="Undo" aria-label="Undo" onMouseDown={keepFocus} onClick={() => runCommand("undo")}>
                ↶
              </button>
              <button type="button" title="Redo" aria-label="Redo" onMouseDown={keepFocus} onClick={() => runCommand("redo")}>
                ↷
              </button>
            </div>
          </div>

          <div
            ref={editorRef}
            className="rte-surface"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-labelledby={labelId}
            aria-required={required || undefined}
            data-placeholder={placeholder ?? (lang === "am" ? "የሥራ ዝርዝሩን እዚህ ይጻፉ…" : "Write responsibilities, requirements, and qualifications…")}
            lang={lang}
            onInput={syncFromEditor}
            onKeyUp={refreshActiveState}
            onMouseUp={refreshActiveState}
            onPaste={handlePaste}
          />

          <div className="rte-footer">
            <span>
              {lang === "am"
                ? "Amharic / Ethiopic typography supported · Safe HTML sanitized on save"
                : "Formatted HTML is safely sanitized and rendered faithfully on public job pages"}
            </span>
            <span className={overLimit ? "is-error" : undefined}>
              {htmlValue.length.toLocaleString()} / {MAX_HTML_LENGTH.toLocaleString()} chars
            </span>
          </div>
        </div>
      ) : (
        <div className="rte-preview-box" lang={lang}>
          {hasVisibleText ? (
            <div
              className="job-description job-description-rich"
              lang={lang}
              dangerouslySetInnerHTML={{ __html: withThemeInk(sanitizeRichHtml(htmlValue)) }}
            />
          ) : (
            <p className="rte-preview-empty">Nothing entered yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
