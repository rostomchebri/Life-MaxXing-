import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client";

export type WealthSummary = {
  netWorth: number | null;
  netWorthDate?: string | null;
  currency?: string;
  income: number;
  expenses: number;
};

export type WealthAccount = {
  id: string;
  name: string;
  type: string;
  currency: string;
  balance: number;
};

export type WealthTransaction = {
  id: string;
  date: string;
  amount: number;
  currency: string;
  category?: string | null;
  description?: string | null;
  type: "income" | "expense" | "transfer";
  accountId?: string | null;
};

export type WealthSnapshot = {
  id: string;
  date: string;
  amount: number;
  currency: string;
};

export type WealthHolding = {
  id: string;
  symbol: string;
  name?: string | null;
  quantity: number;
  costBasis?: number | null;
  currency: string;
  accountId?: string | null;
};

const keys = {
  all: ["wealth"] as const,
  summary: ["wealth", "summary"] as const,
  accounts: ["wealth", "accounts"] as const,
  transactions: ["wealth", "transactions"] as const,
  snapshots: ["wealth", "snapshots"] as const,
  holdings: ["wealth", "holdings"] as const,
};

export function useWealthSummary() {
  return useQuery({
    queryKey: keys.summary,
    queryFn: () => apiRequest<{ data: WealthSummary }>("/api/v1/wealth/summary"),
  });
}
export function useWealthAccounts() {
  return useQuery({
    queryKey: keys.accounts,
    queryFn: () => apiRequest<{ data: WealthAccount[] }>("/api/v1/wealth/accounts"),
  });
}
export function useWealthTransactions() {
  return useQuery({
    queryKey: keys.transactions,
    queryFn: () => apiRequest<{ data: WealthTransaction[] }>("/api/v1/wealth/transactions"),
  });
}
export function useWealthSnapshots() {
  return useQuery({
    queryKey: keys.snapshots,
    queryFn: () => apiRequest<{ data: WealthSnapshot[] }>("/api/v1/wealth/snapshots"),
  });
}
export function useWealthHoldings() {
  return useQuery({
    queryKey: keys.holdings,
    queryFn: () => apiRequest<{ data: WealthHolding[] }>("/api/v1/wealth/holdings"),
  });
}

function useInvalidateWealth() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: keys.all });
}

export function useCreateAccount() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (body: { name: string; type: string; currency: string; balance: number }) =>
      apiRequest("/api/v1/wealth/accounts", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useUpdateAccount() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; type?: string; currency?: string; balance?: number }) =>
      apiRequest(`/api/v1/wealth/accounts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useDeleteAccount() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/wealth/accounts/${id}`, { method: "DELETE" }),
    onSuccess: inv,
  });
}

export function useCreateTransaction() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (body: {
      date: string; amount: number; currency: string; category?: string; description?: string;
      type: "income" | "expense" | "transfer"; accountId?: string | null;
    }) => apiRequest("/api/v1/wealth/transactions", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useUpdateTransaction() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; date?: string; amount?: number; currency?: string; category?: string | null; description?: string | null; type?: "income" | "expense" | "transfer"; accountId?: string | null }) =>
      apiRequest(`/api/v1/wealth/transactions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useDeleteTransaction() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/wealth/transactions/${id}`, { method: "DELETE" }),
    onSuccess: inv,
  });
}

export function useCreateSnapshot() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (body: { date: string; amount: number; currency: string }) =>
      apiRequest("/api/v1/wealth/snapshots", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useUpdateSnapshot() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; date?: string; amount?: number; currency?: string }) =>
      apiRequest(`/api/v1/wealth/snapshots/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useDeleteSnapshot() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/wealth/snapshots/${id}`, { method: "DELETE" }),
    onSuccess: inv,
  });
}

export function useCreateHolding() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (body: { symbol: string; name?: string; quantity: number; costBasis?: number; currency: string; accountId?: string | null }) =>
      apiRequest("/api/v1/wealth/holdings", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useUpdateHolding() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; symbol?: string; name?: string | null; quantity?: number; costBasis?: number | null; currency?: string; accountId?: string | null }) =>
      apiRequest(`/api/v1/wealth/holdings/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv,
  });
}
export function useDeleteHolding() {
  const inv = useInvalidateWealth();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/api/v1/wealth/holdings/${id}`, { method: "DELETE" }),
    onSuccess: inv,
  });
}