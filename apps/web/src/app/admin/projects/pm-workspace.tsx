"use client";

import {
  useState,
  useRef,
  useEffect,
} from "react";

import type { FormEvent } from "react";

import { useRouter } from "next/navigation";

import {
  fetchTasksAction,
  createTaskAction,
  updateTaskAction,
  moveTaskAction,
  fetchMilestonesAction,
  createMilestoneAction,
  updateMilestoneAction,
  fetchMembersAction,
  fetchStaffAction,
  addMemberAction,
  updateMemberAction,
  removeMemberAction,
  fetchActivitiesAction,
} from "./pm-actions";

import {
  TASK_STATUSES,
  PRIORITIES,
  PROJECT_ROLES,
} from "./pm-types";

import type {
  ManagedProject,
  ProjectTask,
  ProjectMilestone,
  ProjectMember,
  ProjectActivity,
  PMStaff,
  PMPage,
  PMResult,
  TaskStatus,
  MilestoneStatus,
  ProjectRole,
  Priority,
} from "./pm-types";

type Tab =
  | "tasks"
  | "milestones"
  | "schedule"
  | "team"
  | "activity";

type Editor = "task" | "milestone" | "member";

const taskTransitions: Record<TaskStatus, TaskStatus[]> = {
  todo: ["in_progress", "blocked", "cancelled"],
  in_progress: ["in_review", "blocked", "cancelled"],
  in_review: ["in_progress", "done", "cancelled"],
  blocked: ["todo", "in_progress", "cancelled"],
  done: [],
  cancelled: [],
};

const milestoneTransitions:
  Record<MilestoneStatus, MilestoneStatus[]> = {

  pending: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function label(value: string) {
  return value.replaceAll("_", " ");
}

export default function PMWorkspace({
  project,
}: {
  project: ManagedProject;
}) {

  const router = useRouter();

  const [tab, setTab] = useState<Tab>("tasks");

  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [milestones, setMilestones] =
    useState<ProjectMilestone[]>([]);

  const [members, setMembers] =
    useState<ProjectMember[]>([]);

  const [staff, setStaff] = useState<PMStaff[]>([]);
  const [staffNext, setStaffNext] = useState(false);
  const [staffPage, setStaffPage] = useState(0);

  const [activities, setActivities] =
    useState<ProjectActivity[]>([]);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [incomplete, setIncomplete] = useState(false);

  const [formVersion, setFormVersion] = useState(0);
  const [editor, setEditor] = useState<Editor>("task");

  const [editingTask, setEditingTask] =
    useState<ProjectTask | null>(null);

  const [editingMilestone, setEditingMilestone] =
    useState<ProjectMilestone | null>(null);

  const [dragged, setDragged] = useState<string | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);

  const busy = useRef(false);
  const version = useRef(0);

  const dragId = useRef<string | null>(null);

  const closed = ["completed", "cancelled"].includes(
    project.status,
  );

  async function collect<T>(
    loader: (page: number) => Promise<PMResult<PMPage<T>>>,
  ) {

    const records: T[] = [];

    // Bound the initial request workload.
    const maxPages = 8;

    for (let page = 1; page <= maxPages; page++) {

      const result = await loader(page);

      if (result.status !== "success") {
        throw new Error(result.message);
      }

      records.push(...result.data.items);

      if (!result.data.has_next_page) {
        return { records, incomplete: false };
      }
    }

    return { records, incomplete: true };
  }

  async function refresh() {

    const request = ++version.current;

    setLoading(true);
    setError("");

    try {

      const [taskData, milestoneData, memberData, activityData] =
        await Promise.all([
          collect(page => fetchTasksAction(project.id, page)),
          collect(page => fetchMilestonesAction(project.id, page)),
          collect(page => fetchMembersAction(project.id, page)),
          collect(page => fetchActivitiesAction(project.id, page)),
        ]);

      if (request !== version.current) return;

      setTasks(taskData.records);
      setMilestones(milestoneData.records);
      setMembers(memberData.records);
      setActivities(activityData.records);

      setIncomplete([
        taskData,
        milestoneData,
        memberData,
        activityData,
      ].some(result => result.incomplete));

    } catch (reason) {

      if (request === version.current) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to load project workspace.",
        );
      }

    } finally {

      if (request === version.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {

    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      version.current += 1;
    };

  // Each project workspace is keyed by its project identifier.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  async function mutate<T>(
    operation: () => Promise<PMResult<T>>,
    closeDialog = false,
  ) {

    if (busy.current) return;

    busy.current = true;
    setSaving(true);
    setError("");

    try {

      const result = await operation();

      if (result.status !== "success") {

        setError(
          result.message
          + (result.status === "unavailable"
            ? " Refresh before retrying."
            : ""),
        );

        return;
      }

      if (closeDialog) dialog.current?.close();

      await refresh();

      router.refresh();

    } catch {

      setError(
        "Request failed. Refresh before retrying.",
      );

    } finally {

      busy.current = false;
      setSaving(false);
    }
  }

  function openTask(task?: ProjectTask) {
    setFormVersion(value => value + 1);

    setEditingTask(task || null);
    setEditor("task");
    setError("");

    dialog.current?.showModal();
  }

  function openMilestone(milestone?: ProjectMilestone) {
    setFormVersion(value => value + 1);

    setEditingMilestone(milestone || null);
    setEditor("milestone");
    setError("");

    dialog.current?.showModal();
  }

  async function loadStaffPage(page: number) {

    try {

      const result = await fetchStaffAction(page);

      if (result.status !== "success") {
        setError(result.message);
        return;
      }

      setStaff(previous => page === 1
        ? result.data.items
        : Array.from(new Map(
            [...previous, ...result.data.items]
              .map(item => [item.id, item]),
          ).values()));

      setStaffPage(page);
      setStaffNext(result.data.has_next_page);

    } catch {

      setError("Staff directory unavailable.");
    }
  }

  async function openMember() {
    setFormVersion(value => value + 1);

    setEditor("member");
    setError("");
    setStaff([]);
    setStaffPage(0);
    setStaffNext(false);

    dialog.current?.showModal();

    await loadStaffPage(1);
  }

  async function moveTask(
    task: ProjectTask,
    target: TaskStatus,
  ) {

    if (
      closed
      || task.status === target
      || !taskTransitions[task.status].includes(target)
    ) return;

    if (
      ["done", "cancelled"].includes(target)
      && !window.confirm(
        `Move this task to ${label(target)}?`,
      )
    ) return;

    await mutate(
      () => moveTaskAction(project.id, task.id, target),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    const data = new FormData(event.currentTarget);

    if (editor === "member") {

      const staff_id = String(data.get("staff_id") || "");

      if (!staff_id) {
        setError("Select an eligible staff member.");
        return;
      }

      const project_role = String(
        data.get("project_role"),
      ) as ProjectRole;

      await mutate(
        () => addMemberAction(project.id, {
          staff_id,
          project_role,
        }),
        true,
      );

      return;
    }

    const title = String(data.get("title") || "").trim();

    const description =
      String(data.get("description") || "").trim() || null;

    const due_date =
      String(data.get("due_date") || "") || null;

    if (!title) {
      setError("Enter a title.");
      return;
    }

    if (editor === "milestone") {

      const payload = {
        title,
        description,
        due_date,
      };

      if (editingMilestone) {

        await mutate(
          () => updateMilestoneAction(
            project.id,
            editingMilestone.id,
            payload,
          ),
          true,
        );

      } else {

        await mutate(
          () => createMilestoneAction(project.id, payload),
          true,
        );
      }

      return;
    }

    const start_date =
      String(data.get("start_date") || "") || null;

    if (start_date && due_date && due_date < start_date) {

      setError("Due date cannot precede start date.");
      return;
    }

    const estimate = String(
      data.get("estimated_minutes") || "",
    );

    const estimated_minutes =
      estimate === "" ? null : Number(estimate);

    if (
      estimated_minutes !== null
      && (
        !Number.isSafeInteger(estimated_minutes)
        || estimated_minutes < 0
        || estimated_minutes > 10000000
      )
    ) {

      setError("Enter a valid estimate in whole minutes.");
      return;
    }

    const payload = {
      title,
      description,
      start_date,
      due_date,
      estimated_minutes,
      priority: String(data.get("priority")) as Priority,
      milestone_id:
        String(data.get("milestone_id") || "") || null,
      assignee_id:
        String(data.get("assignee_id") || "") || null,
    };

    if (editingTask) {

      await mutate(
        () => updateTaskAction(
          project.id,
          editingTask.id,
          payload,
        ),
        true,
      );

    } else {

      await mutate(
        () => createTaskAction(project.id, payload),
        true,
      );
    }
  }

  const scheduled = [
    ...tasks.filter(task => task.due_date).map(task => ({
      id: task.id,
      title: task.title,
      due: task.due_date!,
      status: task.status,
      type: "Task",
    })),
    ...milestones.filter(item => item.due_date).map(item => ({
      id: item.id,
      title: item.title,
      due: item.due_date!,
      status: item.status,
      type: "Milestone",
    })),
  ].sort((a, b) => a.due.localeCompare(b.due));

  return (

    <section className="pm-workspace">

      <div className="pm-section-heading">
        <h2>Project workspace</h2>

        <button
          className="pm-button"
          disabled={loading || saving}
          onClick={() => void refresh()}
        >
          Refresh
        </button>
      </div>

      <nav className="pm-tabs" aria-label="Workspace sections">

        {([
          ["tasks", "Task board"],
          ["milestones", "Milestones"],
          ["schedule", "Schedule"],
          ["team", "Team"],
          ["activity", "Activity"],
        ] as const).map(([value, name]) => (

          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            data-active={tab === value}
            onClick={() => setTab(value)}
          >
            {name}
          </button>

        ))}

      </nav>

      {loading && <p role="status">Loading workspace...</p>}

      {error && <p className="pm-error" role="alert">{error}</p>}

      {incomplete && (
        <p className="pm-caption">
          Showing up to 200 records per section.
          Additional records are not included in this workspace view.
        </p>
      )}

      {closed && (
        <p className="pm-caption">
          This project is closed. Work management is read-only.
        </p>
      )}

      {tab === "tasks" && (

        <>
          <div className="pm-section-heading">
            <h3>Task board</h3>

            {!closed && (
              <button
                className="pm-primary"
                disabled={saving || loading}
                onClick={() => openTask()}
              >
                + New task
              </button>
            )}
          </div>

          <div className="pm-kanban">

            {TASK_STATUSES.map(status => (

              <section
                className="pm-kanban-column"
                data-status={status}
                data-drop-active={Boolean(
                  dragged
                  && tasks.some(task =>
                    task.id === dragged
                    && taskTransitions[task.status].includes(status),
                  ),
                )}
                key={status}
                onDragOver={event => {
                  const task = tasks.find(
                    item => item.id === dragId.current,
                  );

                  if (
                    task
                    && !closed
                    && !saving
                    && taskTransitions[task.status].includes(status)
                  ) {
                    event.preventDefault();
                  }
                }}
                onDrop={event => {
                  event.preventDefault();

                  const task = tasks.find(
                    item => item.id === dragId.current,
                  );

                  dragId.current = null;
                  setDragged(null);

                  if (task) void moveTask(task, status);
                }}
              >

                <h3>
                  {label(status)}
                  <span>
                    {tasks.filter(task => task.status === status).length}
                  </span>
                </h3>

                {tasks.filter(task => task.status === status)
                  .map(task => (

                    <article
                      key={task.id}
                      className="pm-task-card"
                      draggable={!closed && !saving}
                      onDragStart={event => {
                        dragId.current = task.id;
                        setDragged(task.id);

                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData(
                          "text/plain",
                          task.id,
                        );
                      }}
                      onDragEnd={() => {
                        dragId.current = null;
                        setDragged(null);
                      }}
                    >

                      <strong>{task.title}</strong>

                      <span className="pm-priority"
                        data-priority={task.priority}>
                        {task.priority}
                      </span>

                      <p className="pm-caption">
                        {task.due_date || "No deadline"}
                      </p>

                      <p className="pm-caption">
                        {task.assignee_id
                          ? "Assigned"
                          : "Unassigned"}
                      </p>

                      {!closed && (
                        <>
                          <button
                            className="pm-button"
                            disabled={saving}
                            onClick={() => openTask(task)}
                          >
                            Edit
                          </button>

                          {taskTransitions[task.status].length > 0 && (
                            <select
                              aria-label={"Move " + task.title}
                              value=""
                              disabled={saving}
                              onChange={event => {
                                if (event.target.value) {
                                  void moveTask(
                                    task,
                                    event.target.value as TaskStatus,
                                  );
                                }
                              }}
                            >
                              <option value="">Move to...</option>
                              {taskTransitions[task.status].map(value => (
                                <option key={value} value={value}>
                                  {label(value)}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      )}

                    </article>

                  ))}

              </section>

            ))}

          </div>
        </>
      )}

      {tab === "milestones" && (

        <>

          <div className="pm-section-heading">
            <h3>Delivery milestones</h3>

            {!closed && (
              <button
                className="pm-primary"
                disabled={saving || loading}
                onClick={() => openMilestone()}
              >
                + New milestone
              </button>
            )}
          </div>

          {milestones.length === 0 && !loading && (
            <p className="pm-caption">No milestones yet.</p>
          )}

          {milestones.map(item => (

            <article className="pm-work-row" key={item.id}>

              <div>
                <strong>{item.title}</strong>
                <p className="pm-caption">
                  {label(item.status)} ? {item.due_date || "No deadline"}
                </p>
              </div>

              {!closed && (
                <div className="pm-form-actions">

                  <button
                    className="pm-button"
                    disabled={saving}
                    onClick={() => openMilestone(item)}
                  >
                    Edit
                  </button>

                  <select
                    aria-label={"Status of " + item.title}
                    value={item.status}
                    disabled={saving}
                    onChange={event => {
                      const status =
                        event.target.value as MilestoneStatus;

                      void mutate(
                        () => updateMilestoneAction(
                          project.id,
                          item.id,
                          { status },
                        ),
                      );
                    }}
                  >
                    {[item.status, ...milestoneTransitions[item.status]]
                      .map(value => (
                        <option value={value} key={value}>
                          {label(value)}
                        </option>
                      ))}
                  </select>

                </div>
              )}

            </article>

          ))}

        </>
      )}

      {tab === "schedule" && (

        <>

          <h3>Project deadline schedule</h3>

          <p className="pm-caption">
            Project start: {project.start_date || "Not scheduled"}
            {" ? "}
            Project deadline: {project.due_date || "Not scheduled"}
          </p>

          {scheduled.length === 0 && (
            <p className="pm-caption">No scheduled deadlines.</p>
          )}

          {scheduled.map(item => (

            <article
              className="pm-work-row"
              key={item.type + item.id}
            >
              <div>
                <strong>{item.title}</strong>
                <p className="pm-caption">
                  {item.type} ? {label(item.status)}
                </p>
              </div>
              <time dateTime={item.due}>{item.due}</time>
            </article>

          ))}

        </>
      )}

      {tab === "team" && (

        <>

          <div className="pm-section-heading">
            <h3>Project team</h3>

            {!closed && (
              <button
                className="pm-primary"
                disabled={saving || loading}
                onClick={() => void openMember()}
              >
                + Add member
              </button>
            )}
          </div>

          {members.map(member => (

            <article
              className="pm-work-row"
              key={member.staff_id}
            >
              <div>
                <strong>
                  {staff.find(item => item.id === member.staff_id)?.email
                    || "Staff " + member.staff_id.slice(0, 8)}
                </strong>

                <p className="pm-caption">
                  {label(member.project_role)}
                </p>
              </div>

              {!closed && (
                <div className="pm-form-actions">

                  <select
                    aria-label="Project member role"
                    value={member.project_role}
                    disabled={saving}
                    onChange={event => {
                      const role =
                        event.target.value as ProjectRole;

                      void mutate(
                        () => updateMemberAction(
                          project.id,
                          member.staff_id,
                          role,
                        ),
                      );
                    }}
                  >
                    {PROJECT_ROLES.map(role => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>

                  <button
                    className="pm-button"
                    disabled={saving}
                    onClick={() => {

                      if (!window.confirm(
                        "Remove this project membership?",
                      )) return;

                      void mutate(
                        () => removeMemberAction(
                          project.id,
                          member.staff_id,
                        ),
                      );
                    }}
                  >
                    Remove
                  </button>

                </div>
              )}

            </article>

          ))}

        </>
      )}

      {tab === "activity" && (

        <>

          <h3>Project activity history</h3>

          {activities.length === 0 && !loading && (
            <p className="pm-caption">No activity recorded.</p>
          )}

          {activities.map(item => (

            <article className="pm-work-row" key={item.id}>

              <div>
                <strong>{label(item.activity_type)}</strong>
                <p>{item.description}</p>
                <p className="pm-caption">
                  {item.created_at}
                </p>
              </div>

            </article>

          ))}

        </>
      )}

      <dialog
        className="pm-dialog"
        ref={dialog}
        onCancel={event => {
          if (busy.current) event.preventDefault();
        }}
      >

        <form
          className="pm-form"
          onSubmit={submit}
          key={
            String(formVersion) + editor
            + (editingTask?.id || "")
            + (editingMilestone?.id || "")
          }
        >

          <h2>
            {editor === "member"
              ? "Add project member"
              : editor === "task"
                ? editingTask ? "Edit task" : "Create task"
                : editingMilestone
                  ? "Edit milestone"
                  : "Create milestone"}
          </h2>

          {editor === "member" ? (

            <>

              <label>
                Eligible staff
                <select name="staff_id" required>

                  <option value="">Select staff</option>

                  {staff.filter(item =>
                    !members.some(
                      member => member.staff_id === item.id,
                    ),
                  ).map(item => (

                    <option key={item.id} value={item.id}>
                      {item.email}
                    </option>

                  ))}

                </select>
              </label>

              {staffNext && (
                <button
                  type="button"
                  className="pm-button"
                  onClick={() => void loadStaffPage(staffPage + 1)}
                >
                  Load more staff
                </button>
              )}

              <label>
                Project role
                <select name="project_role" defaultValue="member">
                  {PROJECT_ROLES.map(role => (
                    <option value={role} key={role}>{role}</option>
                  ))}
                </select>
              </label>

            </>

          ) : (

            <>

              <label>
                Title
                <input
                  name="title"
                  required
                  maxLength={160}
                  defaultValue={
                    editor === "task"
                      ? editingTask?.title || ""
                      : editingMilestone?.title || ""
                  }
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  rows={4}
                  maxLength={10000}
                  defaultValue={
                    editor === "task"
                      ? editingTask?.description || ""
                      : editingMilestone?.description || ""
                  }
                />
              </label>

              <label>
                Due date
                <input
                  type="date"
                  name="due_date"
                  defaultValue={
                    editor === "task"
                      ? editingTask?.due_date || ""
                      : editingMilestone?.due_date || ""
                  }
                />
              </label>

              {editor === "task" && (

                <>

                  <div className="pm-form-grid">

                    <label>
                      Start date
                      <input
                        type="date"
                        name="start_date"
                        defaultValue={editingTask?.start_date || ""}
                      />
                    </label>

                    <label>
                      Estimated minutes
                      <input
                        type="number"
                        name="estimated_minutes"
                        min={0}
                        max={10000000}
                        step={1}
                        defaultValue={
                          editingTask?.estimated_minutes ?? ""
                        }
                      />
                    </label>

                  </div>

                  <label>
                    Priority
                    <select
                      name="priority"
                      defaultValue={editingTask?.priority || "medium"}
                    >
                      {PRIORITIES.map(value => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Milestone
                    <select
                      name="milestone_id"
                      defaultValue={editingTask?.milestone_id || ""}
                    >

                      <option value="">No milestone</option>

                      {editingTask?.milestone_id
                        && !milestones.some(item =>
                          item.id === editingTask.milestone_id,
                        ) && (
                          <option value={editingTask.milestone_id}>
                            Current milestone
                          </option>
                        )}

                      {milestones.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Assignee
                    <select
                      name="assignee_id"
                      defaultValue={editingTask?.assignee_id || ""}
                    >

                      <option value="">Unassigned</option>

                      {editingTask?.assignee_id
                        && !members.some(member =>
                          member.staff_id === editingTask.assignee_id,
                        ) && (
                          <option value={editingTask.assignee_id}>
                            Current assignee
                          </option>
                        )}

                      {members.filter(item =>
                        item.project_role !== "viewer",
                      ).map(item => (

                        <option
                          value={item.staff_id}
                          key={item.staff_id}
                        >
                          {staff.find(
                            entry => entry.id === item.staff_id,
                          )?.email
                            || "Staff " + item.staff_id.slice(0, 8)}
                          {" ? "}{item.project_role}
                        </option>

                      ))}

                    </select>
                  </label>

                </>
              )}

            </>
          )}

          {error && <p role="alert">{error}</p>}

          <div className="pm-form-actions">

            <button
              type="button"
              className="pm-button"
              disabled={saving}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="pm-primary"
              disabled={saving || loading}
            >
              {saving ? "Saving..." : "Save"}
            </button>

          </div>

        </form>

      </dialog>

    </section>
  );
}
