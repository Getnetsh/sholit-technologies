"use server";

import { loadAuditEvent } from "./audit-client";

export async function inspectAuditEvent(id: string) {
  return loadAuditEvent(id);
}
