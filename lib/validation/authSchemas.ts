import { z } from "zod";

/** Used only by the E2E test credentials provider. */
export const signinSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const brandOnboardingSchema = z.object({
  companyName: z.string().min(1, "Company name is required.").max(120),
});

export type BrandOnboardingInput = z.infer<typeof brandOnboardingSchema>;
