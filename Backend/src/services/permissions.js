/** Staff permissions per role. Checked on the server for every admin request. */
export const PERMISSIONS = {
  SUPER_ADMIN: ["content:read", "content:write", "content:publish", "leads:read", "leads:write", "leads:delete", "leads:export", "settings:write", "media:write", "team:write", "audit:read", "customers:read", "customers:write", "access:write", "agents:write", "orders:write"],
  ADMIN: ["content:read", "content:write", "content:publish", "leads:read", "leads:write", "leads:delete", "leads:export", "settings:write", "media:write", "team:write", "audit:read", "customers:read", "customers:write", "access:write", "agents:write", "orders:write"],
  MANAGER: ["content:read", "content:write", "content:publish", "leads:read", "leads:write", "leads:export", "media:write", "customers:read", "access:write", "orders:write"],
  STAFF: ["content:read", "content:write", "leads:read", "leads:write", "media:write", "customers:read"],
};

export const ROLE_RANK = { STAFF: 1, MANAGER: 2, ADMIN: 3, SUPER_ADMIN: 4 };

export function can(role, permission) {
  return (PERMISSIONS[role] ?? []).includes(permission);
}

/**
 * Who may assign which role / manage whom. A staff member can only manage
 * accounts ranked strictly below them, and only assign roles below their own,
 * except SUPER_ADMIN, who can manage everyone (incl. other super admins).
 */
export function canManage(actorRole, targetRole) {
  if (actorRole === "SUPER_ADMIN") return true;
  return (ROLE_RANK[actorRole] ?? 0) > (ROLE_RANK[targetRole] ?? 99);
}

export function permissionsFor(role) {
  return [...(PERMISSIONS[role] ?? [])];
}
