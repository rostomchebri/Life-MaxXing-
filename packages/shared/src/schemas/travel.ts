import { z } from "zod";

export const createTripSchema = z.object({
  name: z.string().trim().min(1).max(200),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateTripSchema = createTripSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const createCountryVisitSchema = z.object({
  tripId: z.string().optional().nullable(),
  country: z.string().trim().min(1).max(100),
  city: z.string().trim().max(100).optional().nullable(),
  visitedAt: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createPlannedTripSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updatePlannedTripSchema = createPlannedTripSchema.partial().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type CreateCountryVisitInput = z.infer<typeof createCountryVisitSchema>;
export type CreatePlannedTripInput = z.infer<typeof createPlannedTripSchema>;
export type UpdatePlannedTripInput = z.infer<typeof updatePlannedTripSchema>;
