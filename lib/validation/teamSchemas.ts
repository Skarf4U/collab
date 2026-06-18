import { z } from "zod";

export const brandRoleSchema = z.enum(["OWNER", "MEMBER", "VIEWER"]);

export const inviteTeamMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  role: brandRoleSchema.default("MEMBER"),
});

export const updateTeamMemberRoleSchema = z.object({
  role: brandRoleSchema,
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(20, "Invalid invitation token."),
});

export type InviteTeamMemberInput = z.infer<typeof inviteTeamMemberSchema>;
export type UpdateTeamMemberRoleInput = z.infer<
  typeof updateTeamMemberRoleSchema
>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
