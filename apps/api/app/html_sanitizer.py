"""Strict allowlist HTML sanitizer and text extractor for rich-text job descriptions."""

import re
from html import escape, unescape
from html.parser import HTMLParser

ALLOWED_TAGS = frozenset({
    "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s",
    "span", "div", "ul", "ol", "li", "blockquote", "hr", "a",
})

VOID_TAGS = frozenset({"br", "hr"})

DROP_CONTENT_TAGS = frozenset({
    "script", "style", "iframe", "object", "embed", "applet",
    "svg", "math", "form", "input", "textarea", "button", "select", "option",
    "meta", "link", "head", "title", "noscript",
})

RICH_HTML_TAG_RE = re.compile(
    r"<\s*/?\s*(?:p|br|h[2-4]|strong|b|em|i|u|s|span|div|ul|ol|li|blockquote|hr|a)\b",
    re.IGNORECASE,
)

COLOR_RE = re.compile(
    r"^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|"
    r"rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|transparent)$",
    re.IGNORECASE,
)

FONT_FAMILY_RE = re.compile(r"^[A-Za-z0-9 ,\"'._-]{1,180}$")
FONT_SIZE_RE = re.compile(r"^(\d+(?:\.\d+)?)(px|rem|em|%)$", re.IGNORECASE)
LINE_HEIGHT_RE = re.compile(r"^(\d+(?:\.\d+)?)(px|em|rem|%)?$", re.IGNORECASE)
SPACING_RE = re.compile(r"^(?:0|(\d+(?:\.\d+)?)(px|rem|em))$", re.IGNORECASE)

ALLOWED_FONT_WEIGHTS = frozenset({"normal", "bold", "400", "500", "600", "700", "800"})
ALLOWED_FONT_STYLES = frozenset({"normal", "italic"})
ALLOWED_TEXT_ALIGN = frozenset({"left", "center", "right", "justify"})
ALLOWED_TEXT_DECORATION = frozenset({"none", "underline", "line-through", "underline line-through"})


def looks_like_rich_html(value: str) -> bool:
    return bool(value and RICH_HTML_TAG_RE.search(value))


def _sanitize_href(value: str) -> str | None:
    cleaned = value.strip()
    if not cleaned or len(cleaned) > 500 or any(ch.isspace() for ch in cleaned):
        return None
    lower = cleaned.lower()
    if lower.startswith(("https://", "mailto:")):
        return cleaned
    if cleaned.startswith("/") and not cleaned.startswith("//") and ".." not in cleaned:
        return cleaned
    return None


def _sanitize_css_declaration(prop: str, raw_val: str) -> str | None:
    name = prop.strip().lower()
    val = re.sub(r"\s+", " ", raw_val.strip())
    if not val or any(bad in val.lower() for bad in ("url(", "expression(", "@import", "\\", "javascript:")):
        return None

    if name == "font-family":
        if FONT_FAMILY_RE.fullmatch(val):
            return f"font-family: {val}"
        return None

    if name == "font-size":
        match = FONT_SIZE_RE.fullmatch(val)
        if not match:
            return None
        amount = float(match.group(1))
        unit = match.group(2).lower()
        bounds = {"px": (10, 42), "rem": (0.7, 2.75), "em": (0.7, 2.75), "%": (70, 260)}
        low, high = bounds[unit]
        if low <= amount <= high:
            return f"font-size: {match.group(1)}{unit}"
        return None

    if name == "font-weight":
        low = val.lower()
        return f"font-weight: {low}" if low in ALLOWED_FONT_WEIGHTS else None

    if name == "font-style":
        low = val.lower()
        return f"font-style: {low}" if low in ALLOWED_FONT_STYLES else None

    if name == "text-decoration":
        low = val.lower()
        return f"text-decoration: {low}" if low in ALLOWED_TEXT_DECORATION else None

    if name in {"color", "background-color"}:
        return f"{name}: {val}" if COLOR_RE.fullmatch(val) else None

    if name == "text-align":
        low = val.lower()
        return f"text-align: {low}" if low in ALLOWED_TEXT_ALIGN else None

    if name == "line-height":
        match = LINE_HEIGHT_RE.fullmatch(val)
        if not match:
            return None
        amount = float(match.group(1))
        unit = (match.group(2) or "").lower()
        if not unit and 1.0 <= amount <= 3.0:
            return f"line-height: {match.group(1)}"
        if unit == "px" and 14 <= amount <= 64:
            return f"line-height: {match.group(1)}px"
        if unit in {"em", "rem"} and 1.0 <= amount <= 3.0:
            return f"line-height: {match.group(1)}{unit}"
        if unit == "%" and 100 <= amount <= 300:
            return f"line-height: {match.group(1)}%"
        return None

    if name in {"margin-top", "margin-bottom", "padding-left"}:
        if val == "0":
            return f"{name}: 0"
        match = SPACING_RE.fullmatch(val)
        if not match or not match.group(1):
            return None
        amount = float(match.group(1))
        unit = match.group(2).lower()
        if (unit == "px" and 0 <= amount <= 56) or (unit in {"rem", "em"} and 0 <= amount <= 3.5):
            return f"{name}: {match.group(1)}{unit}"
        return None

    return None


def sanitize_style(raw_style: str) -> str:
    declarations: list[str] = []
    seen: dict[str, int] = {}
    for part in raw_style.split(";"):
        if ":" not in part:
            continue
        prop, val = part.split(":", 1)
        cleaned = _sanitize_css_declaration(prop, val)
        if cleaned:
            key = cleaned.split(":", 1)[0]
            if key in seen:
                declarations[seen[key]] = cleaned
            else:
                seen[key] = len(declarations)
                declarations.append(cleaned)
    return "; ".join(declarations)


class _RichHTMLSanitizer(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.out: list[str] = []
        self.stack: list[str] = []
        self.drop_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        low = tag.lower()
        if low in DROP_CONTENT_TAGS:
            self.drop_depth += 1
            return
        if self.drop_depth > 0:
            return
        # Map h1 -> h2 and h5/h6 -> h4 to preserve page heading hierarchy safely.
        if low == "h1":
            low = "h2"
        elif low in {"h5", "h6"}:
            low = "h4"
        if low not in ALLOWED_TAGS:
            return

        safe_attrs: list[str] = []
        attr_map = {k.lower(): (v or "") for k, v in attrs if k}

        if "style" in attr_map:
            cleaned_style = sanitize_style(attr_map["style"])
            if cleaned_style:
                safe_attrs.append(f'style="{escape(cleaned_style, quote=True)}"')

        if "dir" in attr_map and attr_map["dir"].strip().lower() in {"ltr", "rtl"}:
            safe_attrs.append(f'dir="{attr_map["dir"].strip().lower()}"')

        if low == "a" and "href" in attr_map:
            href = _sanitize_href(attr_map["href"])
            if href:
                safe_attrs.append(f'href="{escape(href, quote=True)}"')
                if href.lower().startswith("https://"):
                    safe_attrs.append('target="_blank"')
                    safe_attrs.append('rel="noopener noreferrer"')

        attr_str = f" {' '.join(safe_attrs)}" if safe_attrs else ""
        if low in VOID_TAGS:
            self.out.append(f"<{low}{attr_str}>")
        else:
            self.out.append(f"<{low}{attr_str}>")
            self.stack.append(low)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        low = tag.lower()
        if low in VOID_TAGS and self.drop_depth == 0:
            self.handle_starttag(low, attrs)

    def handle_endtag(self, tag: str) -> None:
        low = tag.lower()
        if low in DROP_CONTENT_TAGS:
            if self.drop_depth > 0:
                self.drop_depth -= 1
            return
        if self.drop_depth > 0:
            return
        if low == "h1":
            low = "h2"
        elif low in {"h5", "h6"}:
            low = "h4"
        if low in ALLOWED_TAGS and low not in VOID_TAGS and low in self.stack:
            while self.stack:
                popped = self.stack.pop()
                self.out.append(f"</{popped}>")
                if popped == low:
                    break

    def handle_data(self, data: str) -> None:
        if self.drop_depth == 0:
            self.out.append(escape(data, quote=False))

    def handle_entityref(self, name: str) -> None:
        if self.drop_depth == 0:
            self.out.append(escape(unescape(f"&{name};"), quote=False))

    def handle_charref(self, name: str) -> None:
        if self.drop_depth == 0:
            self.out.append(escape(unescape(f"&#{name};"), quote=False))

    def close_remaining(self) -> str:
        while self.stack:
            self.out.append(f"</{self.stack.pop()}>")
        return "".join(self.out).strip()


def sanitize_rich_html(raw: str) -> str:
    """Sanitize rich HTML against a strict allowlist of tags and safe CSS properties."""
    parser = _RichHTMLSanitizer()
    parser.feed(raw)
    parser.close()
    return parser.close_remaining()


def html_to_structured_text(raw: str) -> str:
    """Convert rich HTML into clean plain text preserving headings and bullets for matching."""
    if not raw or not looks_like_rich_html(raw):
        return raw or ""
    text = re.sub(r"<\s*(?:script|style)[^>]*>.*?<\s*/\s*(?:script|style)\s*>", " ", raw, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"<\s*h[1-6][^>]*>", "\n## ", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*/\s*h[1-6]\s*>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*li[^>]*>", "\n- ", text, flags=re.IGNORECASE)
    text = re.sub(r"<\s*(?:br\s*/?|/\s*(?:p|div|li|blockquote|ul|ol|tr))\s*>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = unescape(text)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.replace("\r\n", "\n").split("\n")]
    return "\n".join(line for line in lines if line)
