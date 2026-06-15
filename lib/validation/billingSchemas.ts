import { z } from "zod";

export const checkoutSchema = z.object({
  planId: z.enum(["pro", "team"]),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
