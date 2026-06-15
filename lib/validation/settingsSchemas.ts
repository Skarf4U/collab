import { z } from "zod";

export const updateDisplayNameSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120),
});

export type UpdateDisplayNameInput = z.infer<typeof updateDisplayNameSchema>;

export const updateCompanyNameSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, "Company name is required.")
    .max(120),
});

export type UpdateCompanyNameInput = z.infer<typeof updateCompanyNameSchema>;
