const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const folder = path.resolve(
  __dirname,
  "../src/app/admin/projects",
);

const cache = new Map();

function loadTS(filename) {

  if (cache.has(filename)) {
    return cache.get(filename).exports;
  }

  const source = fs.readFileSync(
    path.join(folder, filename + ".ts"),
    "utf8",
  );

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;

  const module = { exports: {} };

  cache.set(filename, module);

  new Function(
    "require",
    "module",
    "exports",
    compiled,
  )(
    dependency => dependency.startsWith("./")
      ? loadTS(dependency.slice(2))
      : require(dependency),
    module,
    module.exports,
  );

  return module.exports;
}

const v = loadTS("pm-validation");

const id = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

const timestamp = "2026-11-28T10:00:00Z";

const project = {
  id,
  lead_id: null,
  customer_id: null,
  created_by: other,
  name: "Test project",
  description: null,
  status: "planning",
  priority: "medium",
  start_date: "2026-12-01",
  due_date: "2026-12-31",
  created_at: timestamp,
  updated_at: timestamp,
};

const task = {
  id: other,
  project_id: id,
  milestone_id: null,
  assignee_id: null,
  created_by: other,
  title: "Test task",
  description: null,
  status: "todo",
  priority: "medium",
  estimated_minutes: 60,
  start_date: null,
  due_date: null,
  created_at: timestamp,
  updated_at: timestamp,
};

const milestone = {
  id: other,
  project_id: id,
  title: "Delivery",
  description: null,
  due_date: "2026-12-31",
  status: "pending",
  created_at: timestamp,
  updated_at: timestamp,
};

const member = {
  project_id: id,
  staff_id: other,
  added_by: other,
  project_role: "developer",
  joined_at: timestamp,
};

const activity = {
  id: other,
  project_id: id,
  actor_id: null,
  activity_type: "created",
  description: "Project created.",
  created_at: timestamp,
};

const progress = {
  total_tasks: 3,
  completed_tasks: 1,
  cancelled_tasks: 1,
  overdue_tasks: 1,
  completion_rate: 50,
};

function page(items) {
  return {
    items,
    page: 1,
    page_size: 25,
    total: items.length,
    has_next_page: false,
  };
}

test("valid project accepted", () => {
  assert.equal(v.validateProject(project), true);
});

test("unknown project status rejected", () => {
  assert.equal(v.validateProject({
    ...project, status: "unknown",
  }), false);
});

test("invalid calendar date rejected", () => {
  assert.equal(v.validDate("2026-02-30"), false);
});

test("valid leap date accepted", () => {
  assert.equal(v.validDate("2028-02-29"), true);
});

test("reversed schedule rejected", () => {
  assert.equal(v.validateProject({
    ...project, due_date: "2026-01-01",
  }), false);
});

test("timezone-less timestamp rejected", () => {
  assert.equal(
    v.validTimestamp("2026-11-28T10:00:00"),
    false,
  );
});

test("valid task accepted", () => {
  assert.equal(v.validateTask(task), true);
});

test("unknown task status rejected", () => {
  assert.equal(v.validateTask({
    ...task, status: "finished",
  }), false);
});

test("negative task estimate rejected", () => {
  assert.equal(v.validateTask({
    ...task, estimated_minutes: -1,
  }), false);
});

test("fractional task estimate rejected", () => {
  assert.equal(v.validateTask({
    ...task, estimated_minutes: 1.5,
  }), false);
});

test("invalid assignee rejected", () => {
  assert.equal(v.validateTask({
    ...task, assignee_id: "invalid",
  }), false);
});

test("valid milestone accepted", () => {
  assert.equal(v.validateMilestone(milestone), true);
});

test("unknown milestone status rejected", () => {
  assert.equal(v.validateMilestone({
    ...milestone, status: "invalid",
  }), false);
});

test("valid member accepted", () => {
  assert.equal(v.validateMember(member), true);
});

test("global role rejected as project role", () => {
  assert.equal(v.validateMember({
    ...member, project_role: "super_admin",
  }), false);
});

test("valid activity accepted", () => {
  assert.equal(v.validateActivity(activity), true);
});

test("invalid activity actor rejected", () => {
  assert.equal(v.validateActivity({
    ...activity, actor_id: "invalid",
  }), false);
});

test("eligible staff accepted", () => {
  assert.equal(v.validateStaff({
    id, email: "test@example.com", role: "employee",
  }), true);
});

test("customer rejected from staff directory", () => {
  assert.equal(v.validateStaff({
    id, email: "test@example.com", role: "customer",
  }), false);
});

test("valid progress accepted", () => {
  assert.equal(v.validateProgress(progress), true);
});

test("incorrect completion rate rejected", () => {
  assert.equal(v.validateProgress({
    ...progress, completion_rate: 33.33,
  }), false);
});

test("impossible completed count rejected", () => {
  assert.equal(v.validateProgress({
    ...progress, completed_tasks: 4,
  }), false);
});

test("impossible overdue count rejected", () => {
  assert.equal(v.validateProgress({
    ...progress, overdue_tasks: 3,
  }), false);
});

test("empty project page accepted", () => {
  assert.equal(v.validatePage(
    page([]), v.validateProject,
  ), true);
});

test("inconsistent pagination rejected", () => {
  assert.equal(v.validatePage({
    ...page([project]), has_next_page: true,
  }, v.validateProject), false);
});

test("malformed nested task rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/tasks`,
    "GET",
    page([{ project_id: id }]),
  ), false);
});

test("cross-project task rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/tasks`,
    "GET",
    page([{ ...task, project_id: other }]),
  ), false);
});

test("matching project task accepted", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/tasks/${other}`,
    "PATCH",
    task,
  ), true);
});

test("mismatched task identifier rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/tasks/${id}`,
    "PATCH",
    task,
  ), false);
});

test("cross-project milestone rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/milestones`,
    "GET",
    page([{ ...milestone, project_id: other }]),
  ), false);
});

test("cross-project member rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/members`,
    "GET",
    page([{ ...member, project_id: other }]),
  ), false);
});

test("cross-project activity rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/activities`,
    "GET",
    page([{ ...activity, project_id: other }]),
  ), false);
});

test("membership deletion response accepted", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}/members/${other}`,
    "DELETE",
    undefined,
  ), true);
});

test("unexpected empty project response rejected", () => {
  assert.equal(v.validatePMResponse(
    `/projects/${id}`,
    "GET",
    undefined,
  ), false);
});

test("unknown endpoint rejected", () => {
  assert.equal(v.validatePMResponse(
    "/unknown", "GET", {},
  ), false);
});
