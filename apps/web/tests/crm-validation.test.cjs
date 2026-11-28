const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const directory = path.resolve(
  __dirname,
  "../src/app/admin/crm",
);

function loadTS(filename) {
  const absolute = path.join(directory, filename);

  const input = fs.readFileSync(
    absolute,
    "utf8",
  );

  const output = ts.transpileModule(input, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
    reportDiagnostics: true,
  });

  const errors = (
    output.diagnostics || []
  ).filter(
    (item) =>
      item.category === ts.DiagnosticCategory.Error,
  );

  assert.equal(errors.length, 0);

  const loaded = new Module(
    absolute,
    module,
  );

  loaded.filename = absolute;
  loaded.paths = module.paths;

  const originalRequire = loaded.require.bind(loaded);

  loaded.require = (name) => {
    if (name === "./crm-types") {
      return loadTS("crm-types.ts");
    }

    return originalRequire(name);
  };

  loaded._compile(
    output.outputText,
    absolute,
  );

  return loaded.exports;
}


const {
  validUUID,
  validateSummary,
  validateLead,
  validatePage,
  validateStaff,
  validateCRMResponse,
} = loadTS("crm-validation.ts");

const id = "12345678-1234-4234-8234-123456789012";
const date = "2026-01-01T10:00:00Z";

function summary() {
  return {
    total_leads: 4,
    total_customers: 3,
    open_leads: 2,
    won_leads: 1,
    lost_leads: 1,
    unassigned_leads: 2,
    overdue_follow_ups: 1,
    conversion_rate: 25,
    timezone: "UTC",
    generated_at: date,
    pipeline: {
      new: 1,
      contacted: 1,
      qualified: 0,
      proposal_sent: 0,
      negotiation: 0,
      won: 1,
      lost: 1,
    },
  };
}

function lead() {
  return {
    id,
    submission_id: null,
    customer_id: null,
    assigned_to: null,
    title: "Test opportunity",
    priority: "medium",
    status: "new",
    next_follow_up_at: null,
    created_at: date,
    updated_at: date,
  };
}

test("valid CRM summary accepted", () => {
  assert.equal(validateSummary(summary()), true);
});

const invalidSummaries = [
  ["inconsistent totals", { total_leads: 100 }],
  ["incorrect conversion", { conversion_rate: 99 }],
  ["negative counts", { unassigned_leads: -1 }],
  ["invalid overdue count", { overdue_follow_ups: 3 }],
  ["malformed pipeline", { pipeline: {} }],
  ["invalid timezone", { timezone: "local" }],
  ["missing timestamp timezone", {
    generated_at: "2026-01-01T10:00:00",
  }],
];

for (const [label, patch] of invalidSummaries) {
  test(`${label} rejected`, () => {
    assert.equal(
      validateSummary({ ...summary(), ...patch }),
      false,
    );
  });
}

test("zero-data summary accepted", () => {
  const value = summary();

  for (const key of Object.keys(value.pipeline)) {
    value.pipeline[key] = 0;
  }

  for (const key of [
    "total_leads",
    "total_customers",
    "open_leads",
    "won_leads",
    "lost_leads",
    "unassigned_leads",
    "overdue_follow_ups",
    "conversion_rate",
  ]) {
    value[key] = 0;
  }

  assert.equal(validateSummary(value), true);
});

test("valid identifier accepted", () => {
  assert.equal(validUUID(id), true);
});

test("malformed identifier rejected", () => {
  assert.equal(validUUID("../admin"), false);
});

test("valid lead accepted", () => {
  assert.equal(validateLead(lead()), true);
});

for (const [label, patch] of [
  ["invalid status", { status: "deleted" }],
  ["invalid priority", { priority: "critical" }],
  ["invalid assignee", { assigned_to: "admin" }],
]) {
  test(`${label} rejected`, () => {
    assert.equal(
      validateLead({ ...lead(), ...patch }),
      false,
    );
  });
}

function page(items) {
  return {
    items,
    page: 1,
    page_size: 20,
    total: items.length,
    has_next_page: false,
  };
}

test("valid page accepted", () => {
  assert.equal(
    validatePage(page([lead()]), validateLead),
    true,
  );
});

test("invalid page rejected", () => {
  assert.equal(
    validatePage(
      { ...page([]), page: 0 },
      validateLead,
    ),
    false,
  );
});

test("invalid nested record rejected", () => {
  assert.equal(
    validatePage(page([{}]), validateLead),
    false,
  );
});

test("restricted staff role rejected", () => {
  assert.equal(
    validateStaff({
      id,
      email: "example@example.com",
      role: "customer",
    }),
    false,
  );
});

test("unknown route rejected", () => {
  assert.equal(
    validateCRMResponse("/unknown", "GET", {}),
    false,
  );
});

test("summary response accepted", () => {
  assert.equal(
    validateCRMResponse("/summary", "GET", summary()),
    true,
  );
});

test("malformed successful response rejected", () => {
  assert.equal(
    validateCRMResponse(
      "/summary",
      "GET",
      { success: true },
    ),
    false,
  );
});

test("matching updated lead accepted", () => {
  assert.equal(
    validateCRMResponse(
      `/leads/${id}`,
      "PATCH",
      lead(),
    ),
    true,
  );
});

test("mismatched lead identity rejected", () => {
  assert.equal(
    validateCRMResponse(
      "/leads/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "PATCH",
      lead(),
    ),
    false,
  );
});

test("cross-lead activity response rejected", () => {
  assert.equal(
    validateCRMResponse(
      `/leads/${id}/activities`,
      "GET",
      page([{
        id,
        lead_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        actor_id: null,
        activity_type: "note",
        description: "Test",
        created_at: date,
      }]),
    ),
    false,
  );
});
