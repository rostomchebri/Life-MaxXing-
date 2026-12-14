import { useEffect, useState, type FormEvent } from "react";
import { tr, trDate } from "../../lib/i18n";
import { Badge, Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Skeleton } from "@life-maxxing/ui";
import { PageHeader } from "../../components/PageHeader";
import { SectionError } from "../../components/SectionError";
import { StatCard } from "../../components/StatCard";
import { useToast } from "../../app/ToastProvider";
import type { ModuleDefinition } from "../types";
import {
  useCountryVisits,
  useCreateCountryVisit,
  useCreatePlannedTrip,
  useCreateTrip,
  useDeleteCountryVisit,
  useDeletePlannedTrip,
  useDeleteTrip,
  usePlannedTrips,
  useTravelSummary,
  useTrips,
  useUpdatePlannedTrip,
  useUpdateTrip,
  type PlannedTrip,
  type Trip,
} from "./api";

function fmtDate(d?: string | null) {
  if (!d) return "—";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "—" : trDate(dt);
}

function TravelWidget() {
  const summary = useTravelSummary();
  if (summary.isError) return <Card><SectionError message={tr("Could not load travel.")} onRetry={() => void summary.refetch()} /></Card>;
  return (
    <Card>
      <StatCard label={tr("Travel")} value={`${summary.data?.data.countries ?? 0}`} delta={tr("Countries visited")} accent="blue" loading={summary.isLoading} />
    </Card>
  );
}

function TravelPage() {
  const toast = useToast();
  const summary = useTravelSummary();
  const trips = useTrips();
  const visits = useCountryVisits();
  const planned = usePlannedTrips();
  const createTrip = useCreateTrip();
  const updateTrip = useUpdateTrip();
  const deleteTrip = useDeleteTrip();
  const createVisit = useCreateCountryVisit();
  const deleteVisit = useDeleteCountryVisit();
  const createPlanned = useCreatePlannedTrip();
  const updatePlanned = useUpdatePlannedTrip();
  const deletePlanned = useDeletePlannedTrip();

  const [tripName, setTripName] = useState("");
  const [tripStart, setTripStart] = useState("");
  const [tripEnd, setTripEnd] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [visitedAt, setVisitedAt] = useState("");
  const [dest, setDest] = useState("");
  const [planStart, setPlanStart] = useState("");
  const [planEnd, setPlanEnd] = useState("");

  const [editTrip, setEditTrip] = useState<Trip | null>(null);
  const [editTripDraft, setEditTripDraft] = useState({ name: "", startDate: "", endDate: "", notes: "" });
  const [editPlan, setEditPlan] = useState<PlannedTrip | null>(null);
  const [editPlanDraft, setEditPlanDraft] = useState({ destination: "", startDate: "", endDate: "", notes: "" });
  const [formError, setFormError] = useState<string | null>(null);

  const anyError = summary.isError || trips.isError || visits.isError || planned.isError;

  useEffect(() => {
    if (editTrip) setEditTripDraft({ name: editTrip.name, startDate: editTrip.startDate ? new Date(editTrip.startDate).toISOString().slice(0, 10) : "", endDate: editTrip.endDate ? new Date(editTrip.endDate).toISOString().slice(0, 10) : "", notes: editTrip.notes ?? "" });
  }, [editTrip]);
  useEffect(() => {
    if (editPlan) setEditPlanDraft({ destination: editPlan.destination, startDate: editPlan.startDate ? new Date(editPlan.startDate).toISOString().slice(0, 10) : "", endDate: editPlan.endDate ? new Date(editPlan.endDate).toISOString().slice(0, 10) : "", notes: editPlan.notes ?? "" });
  }, [editPlan]);

  async function onCreateTrip(e: FormEvent) {
    e.preventDefault();
    if (!tripName.trim()) return;
    await createTrip.mutateAsync({
      name: tripName.trim(),
      ...(tripStart ? { startDate: new Date(tripStart).toISOString() } : {}),
      ...(tripEnd ? { endDate: new Date(tripEnd).toISOString() } : {}),
    });
    toast.success(tr("Trip added"));
    setTripName(""); setTripStart(""); setTripEnd("");
  }

  async function onCreateVisit(e: FormEvent) {
    e.preventDefault();
    if (!country.trim()) return;
    await createVisit.mutateAsync({
      country: country.trim(),
      ...(city ? { city } : {}),
      ...(visitedAt ? { visitedAt: new Date(visitedAt).toISOString() } : {}),
    });
    toast.success(tr("Country visit added"));
    setCountry(""); setCity(""); setVisitedAt("");
  }

  async function onCreatePlanned(e: FormEvent) {
    e.preventDefault();
    if (!dest.trim()) return;
    await createPlanned.mutateAsync({
      destination: dest.trim(),
      ...(planStart ? { startDate: new Date(planStart).toISOString() } : {}),
      ...(planEnd ? { endDate: new Date(planEnd).toISOString() } : {}),
    });
    toast.success(tr("Planned trip added"));
    setDest(""); setPlanStart(""); setPlanEnd("");
  }

  async function onSaveTrip(e: FormEvent) {
    e.preventDefault();
    if (!editTrip) return;
    if (!editTripDraft.name.trim()) { setFormError(tr("Trip name is required.")); return; }
    setFormError(null);
    await updateTrip.mutateAsync({ id: editTrip.id, name: editTripDraft.name.trim(), startDate: editTripDraft.startDate ? new Date(editTripDraft.startDate).toISOString() : null, endDate: editTripDraft.endDate ? new Date(editTripDraft.endDate).toISOString() : null, notes: editTripDraft.notes || null });
    toast.success(tr("Trip updated"));
    setEditTrip(null);
  }
  async function onSavePlanned(e: FormEvent) {
    e.preventDefault();
    if (!editPlan) return;
    if (!editPlanDraft.destination.trim()) { setFormError(tr("Destination is required.")); return; }
    setFormError(null);
    await updatePlanned.mutateAsync({ id: editPlan.id, destination: editPlanDraft.destination.trim(), startDate: editPlanDraft.startDate ? new Date(editPlanDraft.startDate).toISOString() : null, endDate: editPlanDraft.endDate ? new Date(editPlanDraft.endDate).toISOString() : null, notes: editPlanDraft.notes || null });
    toast.success(tr("Planned trip updated"));
    setEditPlan(null);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={tr("Travel")}
        title={tr("Countries & trips")}
        lead={tr("Log trips and country visits, and plan upcoming destinations. Photo uploads: TODO.")}
      />

      {anyError ? <SectionError message={tr("Some travel data could not be loaded.")} onRetry={() => { void summary.refetch(); void trips.refetch(); void visits.refetch(); void planned.refetch(); }} /> : null}

      <section className="stats-grid" aria-label={tr("Travel metrics")}>
        <StatCard label={tr("Countries")} value={`${summary.data?.data.countries ?? 0}`} delta={tr("Visited")} accent="blue" loading={summary.isLoading} />
        <StatCard label={tr("Trips")} value={`${summary.data?.data.trips ?? 0}`} delta={tr("Recorded")} accent="blue" loading={summary.isLoading} />
        <StatCard label={tr("Planned")} value={`${summary.data?.data.planned ?? 0}`} delta={tr("Upcoming")} accent="blue" loading={summary.isLoading} />
      </section>

      <div className="module-grid">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Trips")}</h2><Badge accent="blue">{trips.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateTrip} className="form-grid">
            <Input placeholder={tr("Trip name")} value={tripName} onChange={(e) => setTripName(e.target.value)} className="form-span-all" />
            <Input type="date" value={tripStart} onChange={(e) => setTripStart(e.target.value)} />
            <Input type="date" value={tripEnd} onChange={(e) => setTripEnd(e.target.value)} />
            <Button type="submit" disabled={createTrip.isPending}>{tr("Add trip")}</Button>
          </form>
          <div className="space-y-2 max-h-72 overflow-auto pr-1">
            {trips.isLoading ? <Skeleton className="h-12 w-full" /> : (trips.data?.data.length ? trips.data.data.map((t) => (
              <div key={t.id} className="border border-line rounded-[8px] px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ivory truncate">{t.name}</p>
                  <p className="text-xs text-limestone">{fmtDate(t.startDate)} – {fmtDate(t.endDate)} · {(t.visits ?? []).length}{tr("stops")}</p>
                </div>
                <div className="flex items-center gap-1"><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditTrip(t); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteTrip.isPending} onClick={() => void deleteTrip.mutateAsync(t.id).then(() => toast.success(tr("Trip deleted")))}>{tr("Delete")}</Button></div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No trips yet. Add a trip to build your timeline.")}</p>)}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Country visits")}</h2><Badge accent="blue">{visits.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateVisit} className="form-grid">
            <Input placeholder={tr("Country")} value={country} onChange={(e) => setCountry(e.target.value)} />
            <Input placeholder={tr("City (optional)")} value={city} onChange={(e) => setCity(e.target.value)} />
            <Input type="date" value={visitedAt} onChange={(e) => setVisitedAt(e.target.value)} />
            <div className="form-span-all"><Button type="submit" disabled={createVisit.isPending}>{tr("Add visit")}</Button></div>
          </form>
          <div className="space-y-2 max-h-72 overflow-auto pr-1">
            {visits.isLoading ? <Skeleton className="h-12 w-full" /> : (visits.data?.data.length ? visits.data.data.map((v) => (
              <div key={v.id} className="border border-line rounded-[8px] px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ivory truncate">{v.country}{v.city ? ` · ${v.city}` : ""}</p>
                  <p className="text-xs text-limestone">{fmtDate(v.visitedAt)}</p>
                </div>
                <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteVisit.isPending} onClick={() => void deleteVisit.mutateAsync(v.id).then(() => toast.success(tr("Visit deleted")))}>{tr("Delete")}</Button>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No country visits logged yet.")}</p>)}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Planned trips")}</h2><Badge accent="blue">{planned.data?.data.length ?? 0}</Badge></div>
        <form onSubmit={onCreatePlanned} className="form-grid">
          <Input placeholder={tr("Destination")} value={dest} onChange={(e) => setDest(e.target.value)} className="form-span-all" />
          <Input type="date" value={planStart} onChange={(e) => setPlanStart(e.target.value)} />
          <Input type="date" value={planEnd} onChange={(e) => setPlanEnd(e.target.value)} />
          <div className="form-span-all"><Button type="submit" disabled={createPlanned.isPending}>{tr("Add planned trip")}</Button></div>
        </form>
        <div className="space-y-2">
          {planned.isLoading ? <Skeleton className="h-12 w-full" /> : (planned.data?.data.length ? planned.data.data.map((p) => (
            <div key={p.id} className="border border-line rounded-[8px] px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-ivory truncate">{p.destination}</p>
                <p className="text-xs text-limestone">{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</p>
              </div>
              <div className="flex items-center gap-1"><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditPlan(p); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deletePlanned.isPending} onClick={() => void deletePlanned.mutateAsync(p.id).then(() => toast.success(tr("Planned trip deleted")))}>{tr("Delete")}</Button></div>
            </div>
          )) : <p className="text-sm text-limestone">{tr("No planned trips yet. Add destinations to your wishlist.")}</p>)}
        </div>
      </Card>

      <Dialog open={!!editTrip} onOpenChange={(o) => { if (!o) { setEditTrip(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit trip")}</DialogTitle><DialogDescription>{tr("Update trip details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveTrip} className="section-stack">
            <Input value={editTripDraft.name} onChange={(e) => setEditTripDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Trip name")} />
            <div className="form-grid">
              <Input type="date" value={editTripDraft.startDate} onChange={(e) => setEditTripDraft((d) => ({ ...d, startDate: e.target.value }))} />
              <Input type="date" value={editTripDraft.endDate} onChange={(e) => setEditTripDraft((d) => ({ ...d, endDate: e.target.value }))} />
            </div>
            <Input value={editTripDraft.notes} onChange={(e) => setEditTripDraft((d) => ({ ...d, notes: e.target.value }))} placeholder={tr("Notes (optional)")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditTrip(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateTrip.isPending}>{updateTrip.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editPlan} onOpenChange={(o) => { if (!o) { setEditPlan(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit planned trip")}</DialogTitle><DialogDescription>{tr("Update planned trip details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSavePlanned} className="section-stack">
            <Input value={editPlanDraft.destination} onChange={(e) => setEditPlanDraft((d) => ({ ...d, destination: e.target.value }))} placeholder={tr("Destination")} />
            <div className="form-grid">
              <Input type="date" value={editPlanDraft.startDate} onChange={(e) => setEditPlanDraft((d) => ({ ...d, startDate: e.target.value }))} />
              <Input type="date" value={editPlanDraft.endDate} onChange={(e) => setEditPlanDraft((d) => ({ ...d, endDate: e.target.value }))} />
            </div>
            <Input value={editPlanDraft.notes} onChange={(e) => setEditPlanDraft((d) => ({ ...d, notes: e.target.value }))} placeholder={tr("Notes (optional)")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditPlan(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updatePlanned.isPending}>{updatePlanned.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const travelModule: ModuleDefinition = {
  id: "travel",
  label: "Travel",
  navLabel: "Travel",
  path: "/travel",
  accent: "blue",
  page: TravelPage,
  widgets: [{ id: "travel-summary", title: "Travel", component: TravelWidget }],
};
