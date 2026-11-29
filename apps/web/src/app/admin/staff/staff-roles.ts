export const STAFF_ROLES = ["super_admin", "admin", "support_manager", "content_editor", "hr_manager", "employee"] as const;
export type StaffRole = typeof STAFF_ROLES[number];

export const ROLE_DETAILS: Record<StaffRole, { label: string; description: string }> = {
  super_admin: { label: "Super admin", description: "Full access, including granting administrator access and verifying products." },
  admin: { label: "Admin", description: "All business modules, and can invite staff below administrator level." },
  support_manager: { label: "Support manager", description: "Inquiries and customer follow-up." },
  content_editor: { label: "Content editor", description: "Portfolio projects and insights." },
  hr_manager: { label: "HR manager", description: "Job postings and applications." },
  employee: { label: "Employee", description: "Assigned projects and tasks." },
};

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}
