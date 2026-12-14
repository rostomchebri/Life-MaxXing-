import { z } from "zod";

export const createExerciseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createWorkoutSchema = z.object({
  date: z.coerce.date(),
  name: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createWorkoutSetSchema = z.object({
  workoutId: z.string().min(1),
  exerciseId: z.string().min(1),
  reps: z.coerce.number().int().nonnegative().optional().nullable(),
  weight: z.coerce.number().nonnegative().optional().nullable(),
  unit: z.string().trim().max(10).optional().nullable(),
  durationSec: z.coerce.number().int().nonnegative().optional().nullable(),
  distance: z.coerce.number().nonnegative().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createBodyMetricSchema = z.object({
  date: z.coerce.date(),
  type: z.string().trim().min(1).max(50), // e.g. weight, body_fat
  value: z.coerce.number(),
  unit: z.string().trim().min(1).max(20),
});

export const updateExerciseSchema = createExerciseSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });
export const updateWorkoutSchema = createWorkoutSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });
export const updateBodyMetricSchema = createBodyMetricSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type CreateExerciseInput = z.infer<typeof createExerciseSchema>;
export type CreateWorkoutInput = z.infer<typeof createWorkoutSchema>;
export type CreateWorkoutSetInput = z.infer<typeof createWorkoutSetSchema>;
export type CreateBodyMetricInput = z.infer<typeof createBodyMetricSchema>;