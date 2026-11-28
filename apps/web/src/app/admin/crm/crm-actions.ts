"use server";

import {
  normalizeCRMFilters,
  buildLeadFilters,
  stageIsVisible,
} from "./crm-filters";

import type {
  CRMFilters,
} from "./crm-filters";

import {
  loadLeads,
  loadLead,
  loadCustomers,
  createLead,
  updateLead,
  loadStaff,
  assignLead,
  loadLeadActivities,
  createActivity,
} from "./crm-client";

import {
  LEAD_STATUSES,
} from "./crm-types";

import type {
  CRMResult,
  CRMPage,
  Lead,
  LeadDetail,
  LeadCreate,
  LeadUpdate,
  Customer,
  StaffMember,
  LeadActivity,
  ActivityCreate,
  LeadStatus,
} from "./crm-types";

export async function fetchPipelineStage(
  status: LeadStatus,
  page: number,
  filters?: CRMFilters,
): Promise<CRMResult<CRMPage<Lead>>> {
  if (
    !LEAD_STATUSES.includes(status)
    || !Number.isSafeInteger(page)
    || page < 1
    || page > 10000
  ) {
    return {
      status: "invalid",
      message: "Invalid pipeline request.",
    };
  }

  const normalized = normalizeCRMFilters(
    filters ? { ...filters } : {},
  );

  if (!stageIsVisible(status, normalized)) {
    return {
      status: "invalid",
      message: "Pipeline stage is outside the active filter.",
    };
  }

  return loadLeads(
    buildLeadFilters(
      normalized,
      page,
      20,
      status,
    ),
  );
}

export async function fetchLeadDetail(
  id: string,
): Promise<CRMResult<LeadDetail>> {
  if (
    typeof id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return {
      status: "invalid",
      message: "Invalid lead identifier.",
    };
  }

  return loadLead(id);
}


export async function searchCRMCustomers(
  search: string,
  page = 1,
): Promise<CRMResult<CRMPage<Customer>>> {
  if (
    typeof search !== "string"
    || search.length > 160
    || !Number.isSafeInteger(page)
    || page < 1
    || page > 10000
  ) {
    return {
      status: "invalid",
      message: "Invalid customer search.",
    };
  }

  return loadCustomers(page, 25, search.trim());
}

export async function createLeadAction(
  payload: LeadCreate,
): Promise<CRMResult<LeadDetail>> {
  if (
    !payload
    || typeof payload.title !== "string"
    || !payload.title.trim()
    || payload.title.length > 160
  ) {
    return {
      status: "invalid",
      message: "A valid opportunity title is required.",
    };
  }

  return createLead(payload);
}

export async function updateLeadAction(
  id: string,
  payload: LeadUpdate,
): Promise<CRMResult<Lead>> {
  if (
    typeof id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    || !payload
    || typeof payload !== "object"
    || Array.isArray(payload)
    || Object.keys(payload).length === 0
  ) {
    return {
      status: "invalid",
      message: "Invalid lead update.",
    };
  }

  return updateLead(id, payload);
}


export async function fetchCRMStaff(
  page = 1,
): Promise<CRMResult<CRMPage<StaffMember>>> {
  if (
    !Number.isSafeInteger(page)
    || page < 1
    || page > 10000
  ) {
    return {
      status: "invalid",
      message: "Invalid staff directory page.",
    };
  }

  return loadStaff(page, 25);
}

export async function assignLeadAction(
  leadId: string,
  staffId: string | null,
): Promise<CRMResult<Lead>> {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    typeof leadId !== "string"
    || !uuid.test(leadId)
    || (
      staffId !== null
      && (
        typeof staffId !== "string"
        || !uuid.test(staffId)
      )
    )
  ) {
    return {
      status: "invalid",
      message: "Invalid staff assignment.",
    };
  }

  return assignLead(leadId, staffId);
}

export async function moveLeadAction(
  leadId: string,
  target: LeadStatus,
): Promise<CRMResult<Lead>> {
  if (!LEAD_STATUSES.includes(target)) {
    return {
      status: "invalid",
      message: "Invalid pipeline stage.",
    };
  }

  return updateLeadAction(leadId, {
    status: target,
  });
}


export async function fetchCRMActivities(
  leadId: string,
  page = 1,
): Promise<CRMResult<CRMPage<LeadActivity>>> {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    typeof leadId !== "string"
    || !uuid.test(leadId)
    || !Number.isSafeInteger(page)
    || page < 1
    || page > 10000
  ) {
    return {
      status: "invalid",
      message: "Invalid activity history request.",
    };
  }

  return loadLeadActivities(leadId, page, 20);
}

export async function createActivityAction(
  leadId: string,
  payload: ActivityCreate,
): Promise<CRMResult<LeadActivity>> {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const types = [
    "note",
    "call",
    "email",
    "meeting",
    "follow_up",
  ];

  if (
    typeof leadId !== "string"
    || !uuid.test(leadId)
    || !payload
    || !types.includes(payload.activity_type)
    || typeof payload.description !== "string"
    || !payload.description.trim()
    || payload.description.length > 5000
  ) {
    return {
      status: "invalid",
      message: "Enter a valid activity description.",
    };
  }

  return createActivity(leadId, {
    activity_type: payload.activity_type,
    description: payload.description.trim(),
  });
}
