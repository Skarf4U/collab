import { describe, expect, it } from "vitest";

import { canRole, type BrandPermission } from "@/lib/team/permissions";

const permissions: BrandPermission[] = [
  "proposal:read",
  "proposal:write",
  "proposal:export",
  "team:read",
  "team:manage",
  "billing:manage",
  "campaign:manage",
  "settings:manage",
];

describe("canRole", () => {
  it("allows owners to perform every brand action", () => {
    for (const permission of permissions) {
      expect(canRole("OWNER", permission)).toBe(true);
    }
  });

  it("limits members to proposal collaboration and team roster reads", () => {
    expect(canRole("MEMBER", "proposal:read")).toBe(true);
    expect(canRole("MEMBER", "proposal:write")).toBe(true);
    expect(canRole("MEMBER", "proposal:export")).toBe(true);
    expect(canRole("MEMBER", "team:read")).toBe(true);
    expect(canRole("MEMBER", "team:manage")).toBe(false);
    expect(canRole("MEMBER", "billing:manage")).toBe(false);
    expect(canRole("MEMBER", "campaign:manage")).toBe(false);
    expect(canRole("MEMBER", "settings:manage")).toBe(false);
  });

  it("keeps viewers read-only", () => {
    expect(canRole("VIEWER", "proposal:read")).toBe(true);
    expect(canRole("VIEWER", "team:read")).toBe(true);
    expect(canRole("VIEWER", "proposal:write")).toBe(false);
    expect(canRole("VIEWER", "proposal:export")).toBe(false);
    expect(canRole("VIEWER", "team:manage")).toBe(false);
    expect(canRole("VIEWER", "billing:manage")).toBe(false);
    expect(canRole("VIEWER", "campaign:manage")).toBe(false);
    expect(canRole("VIEWER", "settings:manage")).toBe(false);
  });
});
