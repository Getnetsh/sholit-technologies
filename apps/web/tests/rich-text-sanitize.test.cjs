const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

function loadSanitizer() {
  const filePath = path.resolve(__dirname, "../src/app/rich-text-sanitize.ts");
  const source = fs.readFileSync(filePath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
    reportDiagnostics: true,
  });
  const errors = (compiled.diagnostics || []).filter(
    (d) => d.category === ts.DiagnosticCategory.Error,
  );
  assert.equal(errors.length, 0);

  const mod = new Module(filePath, module);
  mod.filename = filePath;
  mod.paths = module.paths;
  mod._compile(compiled.outputText, filePath);
  return mod.exports;
}

const { sanitizeRichHtml, legacyJobTextToHtml, looksLikeRichHtml } = loadSanitizer();

test("preserves safe rich formatting and Ethiopic font stacks", () => {
  const input =
    '<h2 style="text-align: center; color: #102b46;">Role Overview</h2>' +
    '<p style="font-family: \'Noto Sans Ethiopic\', Kefa, sans-serif; font-size: 17px; line-height: 1.9;">' +
    '<strong>አስፈላጊ ክህሎቶች</strong> <span style="background-color: #fef08a;">Python</span></p>' +
    '<ul><li>FastAPI</li><li>PostgreSQL</li></ul>';

  const out = sanitizeRichHtml(input);
  assert.match(out, /<h2 style="text-align: center; color: #102b46">/);
  assert.match(out, /font-family: 'Noto Sans Ethiopic', Kefa, sans-serif/);
  assert.match(out, /font-size: 17px/);
  assert.match(out, /line-height: 1\.9/);
  assert.match(out, /background-color: #fef08a/);
  assert.match(out, /<ul><li>FastAPI<\/li><li>PostgreSQL<\/li><\/ul>/);
});

test("strips scripts, event handlers, iframes, javascript links, and CSS url()", () => {
  const malicious =
    '<script>alert(1)</script>' +
    '<iframe src="https://evil.test"></iframe>' +
    '<p onclick="steal()" style="background: url(https://evil.test/x); color: #123456;">Hello</p>' +
    '<a href="javascript:alert(2)">Click</a>' +
    '<a href="https://sholit.com/careers">Careers</a>';

  const out = sanitizeRichHtml(malicious);
  assert.ok(!out.includes("script"));
  assert.ok(!out.includes("alert("));
  assert.ok(!out.includes("iframe"));
  assert.ok(!out.includes("onclick"));
  assert.ok(!out.includes("url("));
  assert.ok(!out.includes("javascript:"));
  assert.match(out, /<p style="color: #123456">Hello<\/p>/);
  assert.match(out, /href="https:\/\/sholit\.com\/careers"/);
  assert.match(out, /rel="noopener noreferrer"/);
});

test("converts legacy markdown job descriptions into semantic HTML", () => {
  const legacy = "## Responsibilities\n- Build APIs\n- Write tests\n\nJoin our team.";
  assert.equal(looksLikeRichHtml(legacy), false);
  const html = legacyJobTextToHtml(legacy);
  assert.equal(looksLikeRichHtml(html), true);
  assert.equal(
    html,
    "<h3>Responsibilities</h3><ul><li>Build APIs</li><li>Write tests</li></ul><p>Join our team.</p>",
  );
});

test("withThemeInk mirrors text colours for display and the sanitizer strips them again", () => {
  const { sanitizeRichHtml, withThemeInk } = loadSanitizer();
  const safe = '<p style="color: #182b3d">A</p><p style="background-color: #fef08a">B</p>';
  const inked = withThemeInk(safe);
  assert.equal(inked, '<p style="color: #182b3d; --rt-ink: #182b3d">A</p><p style="background-color: #fef08a">B</p>');
  assert.equal(sanitizeRichHtml(inked), safe);
});
