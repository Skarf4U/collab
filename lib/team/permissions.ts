import type { BrandRole } from "@prisma/client";

export type BrandPermission =
  | "proposal:read"
  | "proposal:write"
  | "proposal:export"
  | "team:read"
  | "team:manage"
  | "billing:manage"
  | "campaign:manage"
  | "settings:manage";

const ROLE_PERMISSIONS: Record<BrandRole, Set<BrandPermission>> = {
  OWNER: new Set([
    "proposal:read",
    "proposal:write",
    "proposal:export",
    "team:read",
    "team:manage",
    "billing:manage",
    "campaign:manage",
    "settings:manage",
  ]),
  MEMBER: new Set([
    "proposal:read",
    "proposal:write",
    "proposal:export",
    "team:read",
  ]),
  VIEWER: new Set(["proposal:read", "team:read"]),
};

export function canRole(role: BrandRole, permission: BrandPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
