import { z } from "zod";

export const createHabitSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional().nullable(),
  color: z.string().trim().max(30).optional().nullable(),
  active: z.boolean().default(true),
});

export const updateHabitSchema = createHabitSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const createHabitLogSchema = z.object({
  habitId: z.string().min(1),
  date: z.coerce.date(),
  completed: z.boolean().default(true),
  note: z.string().trim().max(500).optional().nullable(),
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
export type CreateHabitLogInput = z.infer<typeof createHabitLogSchema>;
