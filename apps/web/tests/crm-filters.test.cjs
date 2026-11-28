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
  normalizeCRMFilters,
  hasActiveFilters,
  buildLeadFilters,
  filterQuery,
  stageIsVisible,
} = loadTS("crm-filters.ts");

const {
  LEAD_STATUSES,
  LEAD_PRIORITIES,
  LEAD_TRANSITIONS,
} = loadTS("crm-types.ts");

test("default filters show all opportunities", () => {
  assert.deepEqual(normalizeCRMFilters(), {
    search: "",
    status: "all",
    priority: "all",
    assignment: "all",
  });
});

test("default filters are inactive", () => {
  assert.equal(
    hasActiveFilters(normalizeCRMFilters()),
    false,
  );
});

test("invalid enum values are rejected", () => {
  assert.deepEqual(
    normalizeCRMFilters({
      status: "unknown",
      priority: "invalid",
      assignment: "other",
    }),
    normalizeCRMFilters(),
  );
});

test("repeated URL parameters are ignored", () => {
  assert.deepEqual(
    normalizeCRMFilters({
      search: ["one", "two"],
      status: ["new", "won"],
    }),
    normalizeCRMFilters(),
  );
});

test("non-string input is ignored", () => {
  assert.deepEqual(
    normalizeCRMFilters({
      search: 123,
      status: {},
      priority: null,
    }),
    normalizeCRMFilters(),
  );
});

test("search text is trimmed", () => {
  assert.equal(
    normalizeCRMFilters({
      search: "  Software company  ",
    }).search,
    "Software company",
  );
});

test("search text is limited to 160 characters", () => {
  assert.equal(
    normalizeCRMFilters({
      search: "a".repeat(300),
    }).search.length,
    160,
  );
});

test("whitespace search is inactive", () => {
  assert.equal(
    hasActiveFilters(
      normalizeCRMFilters({ search: "   " }),
    ),
    false,
  );
});

for (const status of LEAD_STATUSES) {
  test(`valid status accepted: ${status}`, () => {
    assert.equal(
      normalizeCRMFilters({ status }).status,
      status,
    );
  });
}

for (const priority of LEAD_PRIORITIES) {
  test(`valid priority accepted: ${priority}`, () => {
    assert.equal(
      normalizeCRMFilters({ priority }).priority,
      priority,
    );
  });
}

test("unassigned filter maps to backend query", () => {
  assert.equal(
    buildLeadFilters(
      normalizeCRMFilters({
        assignment: "unassigned",
      }),
    ).unassigned,
    true,
  );
});

test("assigned filter maps to explicit false", () => {
  assert.equal(
    buildLeadFilters(
      normalizeCRMFilters({
        assignment: "assigned",
      }),
    ).unassigned,
    false,
  );
});

test("all assignments omits assignment constraint", () => {
  assert.equal(
    Object.hasOwn(
      buildLeadFilters(normalizeCRMFilters()),
      "unassigned",
    ),
    false,
  );
});

test("combined filters preserve search and pagination", () => {
  const filters = normalizeCRMFilters({
    search: "Software",
    status: "new",
    priority: "high",
    assignment: "unassigned",
  });

  assert.deepEqual(
    buildLeadFilters(filters, 3, 20),
    {
      page: 3,
      page_size: 20,
      search: "Software",
      status: "new",
      priority: "high",
      unassigned: true,
    },
  );
});

test("stage pagination preserves active filters", () => {
  const filters = normalizeCRMFilters({
    search: "AI",
    priority: "urgent",
    assignment: "assigned",
  });

  assert.deepEqual(
    buildLeadFilters(
      filters,
      2,
      20,
      "qualified",
    ),
    {
      page: 2,
      page_size: 20,
      search: "AI",
      status: "qualified",
      priority: "urgent",
      unassigned: false,
    },
  );
});

test("URL encoding preserves reserved characters", () => {
  const query = filterQuery(
    normalizeCRMFilters({
      search: "AI & Cloud + 100%",
    }),
  );

  const params = new URLSearchParams(query);

  assert.equal(
    params.get("search"),
    "AI & Cloud + 100%",
  );
});

test("empty filters produce clean URL", () => {
  assert.equal(
    filterQuery(normalizeCRMFilters()),
    "",
  );
});

test("URL filter roundtrip preserves values", () => {
  const initial = normalizeCRMFilters({
    search: "Acme",
    status: "contacted",
    priority: "high",
    assignment: "assigned",
  });

  const restored = normalizeCRMFilters(
    Object.fromEntries(
      new URLSearchParams(filterQuery(initial)),
    ),
  );

  assert.deepEqual(restored, initial);
});

test("all stages visible with default filters", () => {
  for (const stage of LEAD_STATUSES) {
    assert.equal(
      stageIsVisible(
        stage,
        normalizeCRMFilters(),
      ),
      true,
    );
  }
});

test("status filter limits visible stages", () => {
  const filters = normalizeCRMFilters({
    status: "qualified",
  });

  assert.equal(
    stageIsVisible("qualified", filters),
    true,
  );

  assert.equal(
    stageIsVisible("new", filters),
    false,
  );
});

test("pipeline contains seven unique stages", () => {
  assert.equal(LEAD_STATUSES.length, 7);
  assert.equal(new Set(LEAD_STATUSES).size, 7);
});

test("closed stages do not expose drag transitions", () => {
  assert.deepEqual(LEAD_TRANSITIONS.won, []);
  assert.deepEqual(LEAD_TRANSITIONS.lost, []);
});

test("invalid stage skipping is not permitted", () => {
  assert.equal(
    LEAD_TRANSITIONS.new.includes("won"),
    false,
  );
});

test("new leads can transition to contacted", () => {
  assert.equal(
    LEAD_TRANSITIONS.new.includes("contacted"),
    true,
  );
});

test("all open stages permit lost transition", () => {
  for (const stage of LEAD_STATUSES) {
    if (stage === "won" || stage === "lost") {
      continue;
    }

    assert.equal(
      LEAD_TRANSITIONS[stage].includes("lost"),
      true,
    );
  }
});

test("all transition targets are valid stages", () => {
  for (const targets of Object.values(
    LEAD_TRANSITIONS,
  )) {
    for (const target of targets) {
      assert.equal(
        LEAD_STATUSES.includes(target),
        true,
      );
    }
  }
});
