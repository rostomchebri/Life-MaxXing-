import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../../lib/api-client";

export type Trip = {
  id: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
  visits?: CountryVisit[];
};

export type CountryVisit = {
  id: string;
  tripId?: string | null;
  country: string;
  city?: string | null;
  visitedAt?: string | null;
  notes?: string | null;
};

export type PlannedTrip = {
  id: string;
  destination: string;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
};

export type TravelSummary = { countries: number; trips: number; planned: number };

const keys = {
  all: ["travel"] as const,
  summary: ["travel", "summary"] as const,
  trips: ["travel", "trips"] as const,
  countries: ["travel", "countries"] as const,
  planned: ["travel", "planned"] as const,
};

const inv = (qc: ReturnType<typeof useQueryClient>) => () => void qc.invalidateQueries({ queryKey: keys.all });

export const useTravelSummary = () =>
  useQuery({ queryKey: keys.summary, queryFn: () => apiRequest<{ data: TravelSummary }>("/api/v1/travel/summary") });
export const useTrips = () =>
  useQuery({ queryKey: keys.trips, queryFn: () => apiRequest<{ data: Trip[] }>("/api/v1/travel/trips") });
export const useCountryVisits = () =>
  useQuery({ queryKey: keys.countries, queryFn: () => apiRequest<{ data: CountryVisit[] }>("/api/v1/travel/countries") });
export const usePlannedTrips = () =>
  useQuery({ queryKey: keys.planned, queryFn: () => apiRequest<{ data: PlannedTrip[] }>("/api/v1/travel/planned") });

export function useCreateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; startDate?: string; endDate?: string; notes?: string }) =>
      apiRequest("/api/v1/travel/trips", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}
export function useUpdateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; startDate?: string | null; endDate?: string | null; notes?: string | null }) =>
      apiRequest(`/api/v1/travel/trips/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}
export function useDeleteTrip() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/travel/trips/${id}`, { method: "DELETE" }), onSuccess: inv(qc) });
}
export function useCreateCountryVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { country: string; city?: string; visitedAt?: string; notes?: string; tripId?: string }) =>
      apiRequest("/api/v1/travel/countries", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}
export function useDeleteCountryVisit() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/travel/countries/${id}`, { method: "DELETE" }), onSuccess: inv(qc) });
}
export function useCreatePlannedTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { destination: string; startDate?: string; endDate?: string; notes?: string }) =>
      apiRequest("/api/v1/travel/planned", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}
export function useUpdatePlannedTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; destination?: string; startDate?: string | null; endDate?: string | null; notes?: string | null }) =>
      apiRequest(`/api/v1/travel/planned/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: inv(qc),
  });
}
export function useDeletePlannedTrip() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/api/v1/travel/planned/${id}`, { method: "DELETE" }), onSuccess: inv(qc) });
}
