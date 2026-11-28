const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(
  path.resolve(
    __dirname,
    "../src/app/admin/ai/ai-validation.ts",
  ),
  "utf8",
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;

const mod = { exports: {} };

new Function(
  "module", "exports", compiled,
)(mod, mod.exports);

const v = mod.exports;

const stamp = "2026-11-28T10:00:00Z";

const metrics = {
  ...Object.fromEntries(
    v.metricKeys.map(key => [key, 0]),
  ),
  conversion_rate: 0,
  completion_rate: 0,
  generated_at: stamp,
  timezone: "UTC",
};

const usage = {
  scope: "current_process",
  started_at: stamp,
  generated_at: stamp,
  generation_attempts: 2,
  successful_generations: 1,
  status_counts: { success: 1, disabled: 1 },
  input_tokens: 10,
  output_tokens: 5,
  total_tokens: 15,
  attempts_with_reported_usage: 1,
};

const analysis = {
  source: "rules",
  requires_human_review: true,
  recommendation: {
    summary: "Review operational records.",
    risk: "low",
    next_actions: ["Review project progress."],
  },
};

test("empty metrics accepted", () => {
  assert.equal(v.validateMetrics(metrics), true);
});

test("negative metric rejected", () => {
  assert.equal(v.validateMetrics({
    ...metrics, total_leads: -1,
  }), false);
});

test("inconsistent lead totals rejected", () => {
  assert.equal(v.validateMetrics({
    ...metrics, open_leads: 1,
  }), false);
});

test("incorrect conversion rate rejected", () => {
  assert.equal(v.validateMetrics({
    ...metrics, conversion_rate: 10,
  }), false);
});

test("invalid timezone rejected", () => {
  assert.equal(v.validateMetrics({
    ...metrics, timezone: "local",
  }), false);
});

test("valid usage accepted", () => {
  assert.equal(v.validateUsage(usage), true);
});

test("inconsistent token totals rejected", () => {
  assert.equal(v.validateUsage({
    ...usage, total_tokens: 99,
  }), false);
});

test("inconsistent generation count rejected", () => {
  assert.equal(v.validateUsage({
    ...usage, generation_attempts: 3,
  }), false);
});

test("valid business analysis accepted", () => {
  assert.equal(v.validateAnalysis({
    ...analysis, metrics,
  }, "business"), true);
});

test("missing human review rejected", () => {
  assert.equal(v.validateAnalysis({
    ...analysis,
    metrics,
    requires_human_review: false,
  }, "business"), false);
});

test("missing business metrics rejected", () => {
  assert.equal(
    v.validateAnalysis(analysis, "business"),
    false,
  );
});

test("valid lead analysis accepted", () => {
  assert.equal(v.validateAnalysis({
    ...analysis,
    recommendation: {
      ...analysis.recommendation,
      qualification: "unassessed",
      suggested_priority: "medium",
    },
  }, "lead"), true);
});

test("missing lead priority rejected", () => {
  assert.equal(
    v.validateAnalysis(analysis, "lead"),
    false,
  );
});

test("valid project plan accepted", () => {
  assert.equal(v.validateAnalysis({
    ...analysis,
    recommendation: {
      ...analysis.recommendation,
      suggested_tasks: ["Review requirements."],
      suggested_milestones: ["Design review."],
    },
  }, "project"), true);
});

test("unknown risk rejected", () => {
  assert.equal(v.validateAnalysis({
    ...analysis,
    metrics,
    recommendation: {
      ...analysis.recommendation,
      risk: "unknown",
    },
  }, "business"), false);
});

test("invalid identifier rejected", () => {
  assert.equal(v.validId("../private"), false);
});
