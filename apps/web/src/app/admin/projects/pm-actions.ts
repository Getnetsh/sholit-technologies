"use server";

import {
  createProject,
  convertProject,
  updateProject,
  loadTasks,
  createTask,
  updateTask,
  updateTaskProgress,
  loadMilestones,
  createMilestone,
  updateMilestone,
  loadMembers,
  loadStaff,
  addMember,
  updateMember,
  removeMember,
  loadActivities,
} from "./pm-client";

import type {
  ProjectCreate,
  ProjectUpdate,
  LeadConversion,
  TaskCreate,
  TaskUpdate,
  TaskStatus,
  MilestoneCreate,
  MilestoneUpdate,
  MemberCreate,
  ProjectRole,
} from "./pm-types";

export async function createProjectAction(payload: ProjectCreate) {
  return createProject(payload);
}

export async function convertProjectAction(payload: LeadConversion) {
  return convertProject(payload);
}

export async function updateProjectAction(
  id: string,
  payload: ProjectUpdate,
) {
  return updateProject(id, payload);
}

export async function fetchTasksAction(
  id: string,
  page = 1,
  status?: TaskStatus,
) {
  return loadTasks(id, { page, page_size: 25, status });
}

export async function createTaskAction(
  id: string,
  payload: TaskCreate,
) {
  return createTask(id, payload);
}

export async function updateTaskAction(
  id: string,
  taskId: string,
  payload: TaskUpdate,
) {
  return updateTask(id, taskId, payload);
}

export async function moveTaskAction(
  id: string,
  taskId: string,
  status: TaskStatus,
) {
  return updateTaskProgress(id, taskId, status);
}

export async function fetchMilestonesAction(
  id: string,
  page = 1,
) {
  return loadMilestones(id, page);
}

export async function createMilestoneAction(
  id: string,
  payload: MilestoneCreate,
) {
  return createMilestone(id, payload);
}

export async function updateMilestoneAction(
  id: string,
  milestoneId: string,
  payload: MilestoneUpdate,
) {
  return updateMilestone(id, milestoneId, payload);
}

export async function fetchMembersAction(
  id: string,
  page = 1,
) {
  return loadMembers(id, page);
}

export async function fetchStaffAction(page = 1) {
  return loadStaff(page);
}

export async function addMemberAction(
  id: string,
  payload: MemberCreate,
) {
  return addMember(id, payload);
}

export async function updateMemberAction(
  id: string,
  staffId: string,
  role: ProjectRole,
) {
  return updateMember(id, staffId, role);
}

export async function removeMemberAction(
  id: string,
  staffId: string,
) {
  return removeMember(id, staffId);
}

export async function fetchActivitiesAction(
  id: string,
  page = 1,
) {
  return loadActivities(id, page);
}
