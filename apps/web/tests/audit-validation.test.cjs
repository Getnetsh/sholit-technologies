const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(
  path.resolve(
    __dirname,
    "../src/app/admin/audit/audit-validation.ts",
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

const id = "12345678-1234-4234-8234-123456789abc";
const actor = "22345678-1234-4234-8234-123456789abc";
const request = "32345678-1234-4234-8234-123456789abc";

const event = {
  id,
  actor_id: actor,
  actor_role: "admin",
  category: "crm",
  action: "created",
  entity_type: "lead",
  entity_id: id,
  outcome: "success",
  request_id: request,
  created_at: "2026-11-28T10:00:00.123456Z",
};

const page = {
  items: [event],
  page: 1,
  page_size: 25,
  total: 1,
  has_next_page: false,
};

test("valid audit event", () => {
  assert.equal(v.validateEvent(event), true);
});

for (const [field, value] of [
  ["id", "../secret"],
  ["request_id", "invalid"],
  ["category", "unknown"],
  ["action", "arbitrary"],
  ["entity_type", "invalid"],
  ["outcome", "invalid"],
  ["actor_role", "invalid"],
  ["actor_id", null],
  ["entity_id", "invalid"],
  ["created_at", "2026-11-28T10:00:00"],
  ["created_at", "2026-02-30T10:00:00Z"],
  ["created_at", "2026-11-28T24:00:00Z"],
]) {
  test(`invalid ${field}: ${value}`, () => {
    assert.equal(
      v.validateEvent({ ...event, [field]: value }),
      false,
    );
  });
}

test("system actor accepted without identity", () => {
  assert.equal(v.validateEvent({
    ...event,
    actor_role: "system",
    actor_id: null,
  }), true);
});

test("system actor cannot claim user identity", () => {
  assert.equal(v.validateEvent({
    ...event,
    actor_role: "system",
  }), false);
});

test("valid page accepted", () => {
  assert.equal(v.validatePage(page), true);
});

test("empty page accepted", () => {
  assert.equal(v.validatePage({
    ...page,
    items: [],
    total: 0,
  }), true);
});

test("incorrect pagination rejected", () => {
  assert.equal(v.validatePage({
    ...page,
    has_next_page: true,
  }), false);
});

test("duplicate events rejected", () => {
  assert.equal(v.validatePage({
    ...page,
    items: [event, event],
    total: 2,
  }), false);
});

test("negative count rejected", () => {
  assert.equal(v.validatePage({
    ...page,
    total: -1,
  }), false);
});

test("invalid page size rejected", () => {
  assert.equal(v.validatePage({
    ...page,
    page_size: 101,
  }), false);
});

test("filters normalized", () => {
  assert.deepEqual(v.normalizeFilters({
    category: "crm",
    outcome: "success",
    page: "3",
    page_size: "50",
  }), {
    category: "crm",
    outcome: "success",
    page: 3,
    page_size: 50,
  });
});

test("invalid filters excluded", () => {
  assert.deepEqual(v.normalizeFilters({
    category: "invalid",
    actor_id: "../secret",
    page: "-1",
    page_size: "999",
  }), {
    page: 1,
    page_size: 25,
  });
});

test("duplicate query values ignored", () => {
  assert.deepEqual(v.normalizeFilters({
    category: ["crm", "ai"],
  }), {
    page: 1,
    page_size: 25,
  });
});

test("valid leap year date", () => {
  assert.equal(v.validDate("2028-02-29"), true);
});

test("invalid leap year date", () => {
  assert.equal(v.validDate("2026-02-29"), false);
});

test("UTC date range converted correctly", () => {
  const filters = v.normalizeFilters({
    start: "2026-11-01",
    end: "2026-12-01",
  });

  assert.equal(
    filters.start,
    "2026-11-01T00:00:00Z",
  );

  assert.equal(
    filters.end,
    "2026-12-01T00:00:00Z",
  );
});

test("API query preserves timestamp", () => {
  const query = new URLSearchParams(v.auditQuery({
    page: 1,
    page_size: 25,
    start: "2026-11-01T00:00:00Z",
  }, true));

  assert.equal(
    query.get("start"),
    "2026-11-01T00:00:00Z",
  );
});

test("frontend query preserves date input", () => {
  const query = new URLSearchParams(v.auditQuery({
    page: 1,
    page_size: 25,
    start: "2026-11-01T00:00:00Z",
  }));

  assert.equal(query.get("start"), "2026-11-01");
});

test("CSV uses actual CRLF line separators", () => {
  const csv = v.buildAuditCsv([event]);

  assert.equal(csv.split("\r\n").length, 3);
  assert.equal(csv.endsWith("\r\n"), true);
});

test("CSV contains the audit identifier", () => {
  assert.ok(v.buildAuditCsv([event]).includes(id));
});

test("CSV formula injection prevented", () => {
  const csv = v.buildAuditCsv([
    { ...event, action: "=1+1" },
  ]);

  assert.ok(csv.includes("\"'=1+1\""));
});

test("CSV embedded quotes escaped", () => {
  const csv = v.buildAuditCsv([
    { ...event, action: 'example "quoted" value' },
  ]);

  assert.ok(csv.includes('""quoted""'));
});

test("empty CSV retains column headers", () => {
  const csv = v.buildAuditCsv([]);

  assert.equal(csv.split("\r\n").length, 2);
  assert.ok(csv.includes('"request_id"'));
});
