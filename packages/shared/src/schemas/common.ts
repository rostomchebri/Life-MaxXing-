import { z } from "zod";

export const idSchema = z.string().min(1);
export const emailSchema = z.string().trim().email();
export const passwordSchema = z.string().min(8).max(128);

export const paginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
