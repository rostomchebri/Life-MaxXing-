import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client";

export type Milestone = {
  id: string;
  goalId: string;
  title: string;
  completed: boolean;
  dueDate?: string | null;
  sortOrder: number;
};

export type Goal = {
  id: string;
  title: string;
  description?: string | null;
  targetDate?: string | null;
  status: string;
  linkedModule?: string | null;
  linkedEntityId?: string | null;
  milestones?: Milestone[];
};

export type GoalsSummary = {
  active: number;
  completedMilestones: number;
  totalMilestones: number;
};

const keys = {
  all: ["goals"] as const,
  summary: ["goals", "summary"] as const,
  list: ["goals", "list"] as const,
};

const inv = (qc: ReturnType<typeof useQueryClient>) => () => void qc.invalidateQueries({ queryKey: keys.all });

export const useGoalsSummary = () =>
  useQuery({ queryKey: keys.summary, queryFn: () => apiRequest<{ data: GoalsSummary }>("/api/v1/goals/summary") });

export const useGoals = () =>
  useQuery({ queryKey: keys.list, queryFn: () => apiRequest<{ data: Goal[] }>("/api/v1/goals/") });

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; description?: string; targetDate?: string; status?: string }) =>
      apiRequest("/api/v1/goals/", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}

export function useUpdateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title?: string; description?: string | null; targetDate?: string | null; status?: string }) =>
      apiRequest(`/api/v1/goals/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/goals/${id}`, { method: "DELETE" }),
    onSuccess: inv(qc),
  });
}

export function useCreateMilestone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { goalId: string; title: string; dueDate?: string }) =>
      apiRequest("/api/v1/goals/milestones", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}

export function useUpdateMilestone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title?: string; completed?: boolean; dueDate?: string | null; sortOrder?: number }) =>
      apiRequest(`/api/v1/goals/milestones/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}

export function useToggleMilestone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      apiRequest(`/api/v1/goals/milestones/${id}`, { method: "PATCH", body: JSON.stringify({ completed }) }),
    onSuccess: inv(qc),
  });
}

export function useDeleteMilestone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/goals/milestones/${id}`, { method: "DELETE" }),
    onSuccess: inv(qc),
  });
}
