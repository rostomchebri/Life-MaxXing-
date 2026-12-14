import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client";

export type FitnessSummary = { workouts: number; metrics: number; prs: number };
export type Exercise = { id: string; name: string; category?: string | null; notes?: string | null };
export type Workout = { id: string; date: string; name?: string | null; notes?: string | null; sets?: WorkoutSet[] };
export type WorkoutSet = { id: string; workoutId: string; exerciseId: string; reps?: number | null; weight?: number | null; unit?: string | null; notes?: string | null };
export type BodyMetric = { id: string; date: string; type: string; value: number; unit: string };

const keys = {
  all: ["fitness"] as const,
  summary: ["fitness", "summary"] as const,
  exercises: ["fitness", "exercises"] as const,
  workouts: ["fitness", "workouts"] as const,
  metrics: ["fitness", "metrics"] as const,
};
const inv = (qc: ReturnType<typeof useQueryClient>) => () => void qc.invalidateQueries({ queryKey: keys.all });

export const useFitnessSummary = () => useQuery({ queryKey: keys.summary, queryFn: () => apiRequest<{ data: FitnessSummary }>("/api/v1/fitness/summary") });
export const useExercises = () => useQuery({ queryKey: keys.exercises, queryFn: () => apiRequest<{ data: Exercise[] }>("/api/v1/fitness/exercises") });
export const useWorkouts = () => useQuery({ queryKey: keys.workouts, queryFn: () => apiRequest<{ data: Workout[] }>("/api/v1/fitness/workouts") });
export const useBodyMetrics = () => useQuery({ queryKey: keys.metrics, queryFn: () => apiRequest<{ data: BodyMetric[] }>("/api/v1/fitness/body-metrics") });

export function useCreateExercise() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { name: string; category?: string; notes?: string }) => apiRequest("/api/v1/fitness/exercises", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useUpdateExercise() { const qc = useQueryClient(); return useMutation({ mutationFn: ({ id, ...b }: { id: string; name?: string; category?: string | null; notes?: string | null }) => apiRequest(`/api/v1/fitness/exercises/${id}`, { method: "PATCH", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useDeleteExercise() { const qc = useQueryClient(); return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/fitness/exercises/${id}`, { method: "DELETE" }), onSuccess: inv(qc) }); }
export function useCreateWorkout() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { date: string; name?: string; notes?: string }) => apiRequest("/api/v1/fitness/workouts", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useUpdateWorkout() { const qc = useQueryClient(); return useMutation({ mutationFn: ({ id, ...b }: { id: string; date?: string; name?: string | null; notes?: string | null }) => apiRequest(`/api/v1/fitness/workouts/${id}`, { method: "PATCH", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useDeleteWorkout() { const qc = useQueryClient(); return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/fitness/workouts/${id}`, { method: "DELETE" }), onSuccess: inv(qc) }); }
export function useCreateSet() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { workoutId: string; exerciseId: string; reps?: number; weight?: number; unit?: string }) => apiRequest("/api/v1/fitness/sets", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useDeleteSet() { const qc = useQueryClient(); return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/fitness/sets/${id}`, { method: "DELETE" }), onSuccess: inv(qc) }); }
export function useCreateBodyMetric() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { date: string; type: string; value: number; unit: string }) => apiRequest("/api/v1/fitness/body-metrics", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useUpdateBodyMetric() { const qc = useQueryClient(); return useMutation({ mutationFn: ({ id, ...b }: { id: string; date?: string; type?: string; value?: number; unit?: string }) => apiRequest(`/api/v1/fitness/body-metrics/${id}`, { method: "PATCH", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useDeleteBodyMetric() { const qc = useQueryClient(); return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/fitness/body-metrics/${id}`, { method: "DELETE" }), onSuccess: inv(qc) }); }