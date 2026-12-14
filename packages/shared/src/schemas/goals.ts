import { z } from "zod";

export const goalModuleEnum = z.enum(["WEALTH", "FITNESS", "TRAVEL", "HABITS", "GOALS"]);

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  targetDate: z.coerce.date().optional().nullable(),
  status: z.string().trim().max(30).default("active"),
  linkedModule: goalModuleEnum.optional().nullable(),
  linkedEntityId: z.string().optional().nullable(),
});

export const updateGoalSchema = createGoalSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const createMilestoneSchema = z.object({
  goalId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  dueDate: z.coerce.date().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  completed: z.boolean().optional(),
  dueDate: z.coerce.date().optional().nullable(),
  sortOrder: z.coerce.number().int().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
