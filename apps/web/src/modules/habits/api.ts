import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client";

export type Habit = { id: string; name: string; description?: string | null; active: boolean; logs?: HabitLog[] };
export type HabitLog = { id: string; habitId: string; date: string; completed: boolean; note?: string | null };
export type HabitsSummary = { active: number; completedToday: number; streak: number };

const keys = { all: ["habits"] as const, summary: ["habits", "summary"] as const, list: ["habits", "list"] as const, logs: ["habits", "logs"] as const };
const inv = (qc: ReturnType<typeof useQueryClient>) => () => void qc.invalidateQueries({ queryKey: keys.all });

export const useHabitsSummary = () => useQuery({ queryKey: keys.summary, queryFn: () => apiRequest<{ data: HabitsSummary }>("/api/v1/habits/summary") });
export const useHabits = () => useQuery({ queryKey: keys.list, queryFn: () => apiRequest<{ data: Habit[] }>("/api/v1/habits/") });
export const useHabitLogs = () => useQuery({ queryKey: keys.logs, queryFn: () => apiRequest<{ data: HabitLog[] }>("/api/v1/habits/logs") });

export function useCreateHabit() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { name: string; description?: string; active?: boolean }) => apiRequest("/api/v1/habits/", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useUpdateHabit() { const qc = useQueryClient(); return useMutation({ mutationFn: ({ id, ...b }: { id: string; name?: string; description?: string | null; active?: boolean }) => apiRequest(`/api/v1/habits/${id}`, { method: "PATCH", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }
export function useDeleteHabit() { const qc = useQueryClient(); return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/habits/${id}`, { method: "DELETE" }), onSuccess: inv(qc) }); }
export function useToggleHabitLog() { const qc = useQueryClient(); return useMutation({ mutationFn: (b: { habitId: string; date: string; completed: boolean }) => apiRequest("/api/v1/habits/logs", { method: "POST", body: JSON.stringify(b) }), onSuccess: inv(qc) }); }