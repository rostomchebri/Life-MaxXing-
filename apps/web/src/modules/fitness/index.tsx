import { useEffect, useState, type FormEvent } from "react";
import { tr, trDate } from "../../lib/i18n";
import { Badge, Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Skeleton } from "@life-maxxing/ui";
import { PageHeader } from "../../components/PageHeader";
import { SectionError } from "../../components/SectionError";
import { StatCard } from "../../components/StatCard";
import { useToast } from "../../app/ToastProvider";
import type { ModuleDefinition } from "../types";
import {
  useBodyMetrics,
  useCreateBodyMetric,
  useCreateExercise,
  useCreateSet,
  useCreateWorkout,
  useDeleteBodyMetric,
  useDeleteExercise,
  useDeleteSet,
  useDeleteWorkout,
  useExercises,
  useFitnessSummary,
  useUpdateBodyMetric,
  useUpdateExercise,
  useUpdateWorkout,
  useWorkouts,
  type BodyMetric,
  type Exercise,
  type Workout,
} from "./api";

function FitnessWidget() {
  const summary = useFitnessSummary();
  if (summary.isError) return <Card><SectionError message={tr("Could not load fitness.")} onRetry={() => void summary.refetch()} /></Card>;
  return (
    <Card>
      <StatCard label={tr("Fitness")} value={`${summary.data?.data.workouts ?? 0}`} delta={tr("Workouts logged")} accent="sage" loading={summary.isLoading} />
    </Card>
  );
}

function FitnessPage() {
  const toast = useToast();
  const summary = useFitnessSummary();
  const exercises = useExercises();
  const workouts = useWorkouts();
  const metrics = useBodyMetrics();
  const createExercise = useCreateExercise();
  const updateExercise = useUpdateExercise();
  const deleteExercise = useDeleteExercise();
  const createWorkout = useCreateWorkout();
  const updateWorkout = useUpdateWorkout();
  const deleteWorkout = useDeleteWorkout();
  const createSet = useCreateSet();
  const deleteSet = useDeleteSet();
  const createMetric = useCreateBodyMetric();
  const updateMetric = useUpdateBodyMetric();
  const deleteMetric = useDeleteBodyMetric();

  const [exName, setExName] = useState("");
  const [exCat, setExCat] = useState("");
  const [wName, setWName] = useState("");
  const [wDate, setWDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [setWorkout, setSetWorkout] = useState("");
  const [setExercise, setSetExercise] = useState("");
  const [setReps, setSetReps] = useState("");
  const [setWeight, setSetWeight] = useState("");
  const [mType, setMType] = useState("weight");
  const [mValue, setMValue] = useState("");
  const [mUnit, setMUnit] = useState("kg");
  const [mDate, setMDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [editExercise, setEditExercise] = useState<Exercise | null>(null);
  const [editExerciseDraft, setEditExerciseDraft] = useState({ name: "", category: "", notes: "" });
  const [editWorkout, setEditWorkout] = useState<Workout | null>(null);
  const [editWorkoutDraft, setEditWorkoutDraft] = useState({ date: "", name: "", notes: "" });
  const [editMetric, setEditMetric] = useState<BodyMetric | null>(null);
  const [editMetricDraft, setEditMetricDraft] = useState({ date: "", type: "weight", value: "", unit: "kg" });
  const [formError, setFormError] = useState<string | null>(null);

  const anyError = summary.isError || exercises.isError || workouts.isError || metrics.isError;

  useEffect(() => {
    if (editExercise) setEditExerciseDraft({ name: editExercise.name, category: editExercise.category ?? "", notes: editExercise.notes ?? "" });
  }, [editExercise]);
  useEffect(() => {
    if (editWorkout) setEditWorkoutDraft({ date: new Date(editWorkout.date).toISOString().slice(0, 10), name: editWorkout.name ?? "", notes: editWorkout.notes ?? "" });
  }, [editWorkout]);
  useEffect(() => {
    if (editMetric) setEditMetricDraft({ date: new Date(editMetric.date).toISOString().slice(0, 10), type: editMetric.type, value: String(editMetric.value), unit: editMetric.unit });
  }, [editMetric]);

  async function onCreateExercise(e: FormEvent) {
    e.preventDefault();
    if (!exName.trim()) return;
    await createExercise.mutateAsync({ name: exName.trim(), ...(exCat ? { category: exCat } : {}) });
    toast.success(tr("Exercise added"));
    setExName(""); setExCat("");
  }
  async function onCreateWorkout(e: FormEvent) {
    e.preventDefault();
    await createWorkout.mutateAsync({ date: new Date(wDate).toISOString(), ...(wName ? { name: wName } : {}) });
    toast.success(tr("Workout created"));
    setWName("");
  }
  async function onCreateSet(e: FormEvent) {
    e.preventDefault();
    if (!setWorkout || !setExercise) return;
    const reps = setReps ? Number(setReps) : undefined;
    const weight = setWeight ? Number(setWeight) : undefined;
    await createSet.mutateAsync({ workoutId: setWorkout, exerciseId: setExercise, ...(reps != null && !Number.isNaN(reps) ? { reps } : {}), ...(weight != null && !Number.isNaN(weight) ? { weight } : {}), unit: "kg" });
    toast.success(tr("Set added"));
    setSetReps(""); setSetWeight("");
  }
  async function onCreateMetric(e: FormEvent) {
    e.preventDefault();
    const value = Number(mValue);
    if (!mType || Number.isNaN(value)) return;
    await createMetric.mutateAsync({ date: new Date(mDate).toISOString(), type: mType, value, unit: mUnit || "kg" });
    toast.success(tr("Body metric added"));
    setMValue("");
  }

  async function onSaveExercise(e: FormEvent) {
    e.preventDefault();
    if (!editExercise) return;
    if (!editExerciseDraft.name.trim()) { setFormError(tr("Exercise name is required.")); return; }
    setFormError(null);
    await updateExercise.mutateAsync({ id: editExercise.id, name: editExerciseDraft.name.trim(), category: editExerciseDraft.category || null, notes: editExerciseDraft.notes || null });
    toast.success(tr("Exercise updated"));
    setEditExercise(null);
  }

  async function onSaveWorkout(e: FormEvent) {
    e.preventDefault();
    if (!editWorkout) return;
    if (!editWorkoutDraft.date) { setFormError(tr("Workout date is required.")); return; }
    setFormError(null);
    await updateWorkout.mutateAsync({ id: editWorkout.id, date: new Date(editWorkoutDraft.date).toISOString(), name: editWorkoutDraft.name || null, notes: editWorkoutDraft.notes || null });
    toast.success(tr("Workout updated"));
    setEditWorkout(null);
  }

  async function onSaveMetric(e: FormEvent) {
    e.preventDefault();
    if (!editMetric) return;
    const value = Number(editMetricDraft.value);
    if (!editMetricDraft.type.trim() || Number.isNaN(value)) { setFormError(tr("Type and a valid numeric value are required.")); return; }
    if (!editMetricDraft.unit.trim()) { setFormError(tr("Unit is required.")); return; }
    setFormError(null);
    await updateMetric.mutateAsync({ id: editMetric.id, date: new Date(editMetricDraft.date).toISOString(), type: editMetricDraft.type.trim(), value, unit: editMetricDraft.unit.trim() });
    toast.success(tr("Body metric updated"));
    setEditMetric(null);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={tr("Fitness")}
        title={tr("Training & body metrics")}
        lead={tr("Log exercises, workouts, sets, and body metrics.")}
      />

      {anyError ? <SectionError message={tr("Some fitness data could not be loaded.")} onRetry={() => { void summary.refetch(); void exercises.refetch(); void workouts.refetch(); void metrics.refetch(); }} /> : null}

      <section className="stats-grid" aria-label={tr("Fitness metrics")}>
        <StatCard label={tr("Workouts")} value={`${summary.data?.data.workouts ?? 0}`} delta={tr("Total logged")} accent="sage" loading={summary.isLoading} />
        <StatCard label={tr("Body metrics")} value={`${summary.data?.data.metrics ?? 0}`} delta={tr("Entries")} accent="sage" loading={summary.isLoading} />
        <StatCard label={tr("Personal records")} value={`${summary.data?.data.prs ?? 0}`} delta={tr("Logged improvements")} accent="sage" loading={summary.isLoading} />
      </section>

      <div className="module-grid">
        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Exercises")}</h2><Badge accent="sage">{exercises.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateExercise} className="form-grid">
            <Input placeholder={tr("Exercise name")} value={exName} onChange={(e) => setExName(e.target.value)} className="form-span-all" />
            <Input placeholder={tr("Category")} value={exCat} onChange={(e) => setExCat(e.target.value)} />
            <div className="form-span-all"><Button type="submit" disabled={createExercise.isPending}>{tr("Add exercise")}</Button></div>
          </form>
          <div className="space-y-2 max-h-64 overflow-auto pr-1">
            {exercises.isLoading ? <Skeleton className="h-10 w-full" /> : (exercises.data?.data.length ? exercises.data.data.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-2">
                <div><p className="text-sm text-ivory">{ex.name}</p><p className="text-xs text-limestone">{ex.category || tr("Uncategorized")}</p></div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditExercise(ex); }}>{tr("Edit")}</Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteExercise.isPending} onClick={() => void deleteExercise.mutateAsync(ex.id).then(() => toast.success(tr("Exercise deleted")))}>{tr("Delete")}</Button>
                </div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No exercises yet. Add exercises to log sets.")}</p>)}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Body metrics")}</h2><Badge accent="sage">{metrics.data?.data.length ?? 0}</Badge></div>
          <form onSubmit={onCreateMetric} className="form-grid">
            <Input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} />
            <Input placeholder={tr("Type (weight)")} value={mType} onChange={(e) => setMType(e.target.value)} />
            <Input placeholder={tr("Value")} value={mValue} onChange={(e) => setMValue(e.target.value)} />
            <Input placeholder={tr("Unit")} value={mUnit} onChange={(e) => setMUnit(e.target.value)} />
            <div className="form-span-all"><Button type="submit" disabled={createMetric.isPending}>{tr("Add metric")}</Button></div>
          </form>
          <div className="space-y-2 max-h-64 overflow-auto pr-1">
            {metrics.isLoading ? <Skeleton className="h-10 w-full" /> : (metrics.data?.data.length ? metrics.data.data.slice(0, 10).map((m) => (
              <div key={m.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-2">
                <div><p className="text-sm text-ivory">{m.type}: <span className="font-mono tabular-nums">{m.value}</span> {m.unit}</p><p className="text-xs text-limestone">{trDate(m.date)}</p></div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditMetric(m); }}>{tr("Edit")}</Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteMetric.isPending} onClick={() => void deleteMetric.mutateAsync(m.id).then(() => toast.success(tr("Body metric deleted")))}>{tr("Delete")}</Button>
                </div>
              </div>
            )) : <p className="text-sm text-limestone">{tr("No body metrics yet.")}</p>)}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Workouts & sets")}</h2><Badge accent="sage">{workouts.data?.data.length ?? 0}</Badge></div>
        <form onSubmit={onCreateWorkout} className="form-grid">
          <Input type="date" value={wDate} onChange={(e) => setWDate(e.target.value)} />
          <Input placeholder={tr("Workout name (optional)")} value={wName} onChange={(e) => setWName(e.target.value)} className="form-span-all" />
          <div className="form-span-all"><Button type="submit" disabled={createWorkout.isPending}>{tr("Create workout")}</Button></div>
        </form>
        <form onSubmit={onCreateSet} className="form-grid border-t border-line pt-4">
          <select value={setWorkout} onChange={(e) => setSetWorkout(e.target.value)} className="ui-input form-span-all">
            <option value="">{tr("Select workout")}</option>
            {(workouts.data?.data ?? []).map((w) => <option key={w.id} value={w.id}>{trDate(w.date)} {w.name ? `· ${w.name}` : ""}</option>)}
          </select>
          <select value={setExercise} onChange={(e) => setSetExercise(e.target.value)} className="ui-input">
            <option value="">{tr("Exercise")}</option>
            {(exercises.data?.data ?? []).map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          </select>
          <Input placeholder={tr("Reps")} value={setReps} onChange={(e) => setSetReps(e.target.value)} />
          <Input placeholder={tr("Weight")} value={setWeight} onChange={(e) => setSetWeight(e.target.value)} />
          <div className="form-span-all"><Button type="submit" variant="secondary" disabled={createSet.isPending || !setWorkout || !setExercise}>{tr("Add set")}</Button></div>
        </form>
        <div className="section-stack">
          {workouts.isLoading ? <Skeleton className="h-16 w-full" /> : (workouts.data?.data.length ? workouts.data.data.map((w) => (
            <div key={w.id} className="border border-line rounded-[8px] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-ivory">{w.name || tr("Workout")}</p><p className="text-xs text-limestone">{trDate(w.date)} · {(w.sets ?? []).length}{tr("sets")}</p></div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditWorkout(w); }}>{tr("Edit")}</Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteWorkout.isPending} onClick={() => void deleteWorkout.mutateAsync(w.id).then(() => toast.success(tr("Workout deleted")))}>{tr("Delete")}</Button>
                </div>
              </div>
              {(w.sets ?? []).length ? (
                <div className="space-y-1">
                  {(w.sets ?? []).map((s) => {
                    const exNameLabel = exercises.data?.data.find((e) => e.id === s.exerciseId)?.name ?? tr("Exercise");
                    return (
                      <div key={s.id} className="flex items-center justify-between text-xs text-limestone border border-line/70 rounded-[6px] px-2 py-1">
                        <span>{exNameLabel}: {s.reps ?? "—"} reps{s.weight != null ? ` × ${s.weight} ${s.unit || "kg"}` : ""}</span>
                        <button className="text-limestone hover:text-ivory" onClick={() => void deleteSet.mutateAsync(s.id).then(() => toast.success(tr("Set removed")))}>{tr("Remove")}</button>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="text-xs text-limestone">{tr("No sets logged yet.")}</p>}
            </div>
          )) : <p className="text-sm text-limestone">{tr("No workouts yet. Create a workout, then add sets.")}</p>)}
        </div>
      </Card>

      <Dialog open={!!editExercise} onOpenChange={(o) => { if (!o) { setEditExercise(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit exercise")}</DialogTitle><DialogDescription>{tr("Update exercise details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveExercise} className="section-stack">
            <Input value={editExerciseDraft.name} onChange={(e) => setEditExerciseDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Name")} />
            <Input value={editExerciseDraft.category} onChange={(e) => setEditExerciseDraft((d) => ({ ...d, category: e.target.value }))} placeholder={tr("Category (optional)")} />
            <Input value={editExerciseDraft.notes} onChange={(e) => setEditExerciseDraft((d) => ({ ...d, notes: e.target.value }))} placeholder={tr("Notes (optional)")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditExercise(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateExercise.isPending}>{updateExercise.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editWorkout} onOpenChange={(o) => { if (!o) { setEditWorkout(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit workout")}</DialogTitle><DialogDescription>{tr("Update workout details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveWorkout} className="section-stack">
            <Input type="date" value={editWorkoutDraft.date} onChange={(e) => setEditWorkoutDraft((d) => ({ ...d, date: e.target.value }))} />
            <Input value={editWorkoutDraft.name} onChange={(e) => setEditWorkoutDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Name (optional)")} />
            <Input value={editWorkoutDraft.notes} onChange={(e) => setEditWorkoutDraft((d) => ({ ...d, notes: e.target.value }))} placeholder={tr("Notes (optional)")} />
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditWorkout(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateWorkout.isPending}>{updateWorkout.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editMetric} onOpenChange={(o) => { if (!o) { setEditMetric(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit body metric")}</DialogTitle><DialogDescription>{tr("Update metric details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveMetric} className="section-stack">
            <Input type="date" value={editMetricDraft.date} onChange={(e) => setEditMetricDraft((d) => ({ ...d, date: e.target.value }))} />
            <Input value={editMetricDraft.type} onChange={(e) => setEditMetricDraft((d) => ({ ...d, type: e.target.value }))} placeholder={tr("Type")} />
            <div className="form-grid">
              <Input value={editMetricDraft.value} onChange={(e) => setEditMetricDraft((d) => ({ ...d, value: e.target.value }))} placeholder={tr("Value")} />
              <Input value={editMetricDraft.unit} onChange={(e) => setEditMetricDraft((d) => ({ ...d, unit: e.target.value }))} placeholder={tr("Unit")} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditMetric(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateMetric.isPending}>{updateMetric.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const fitnessModule: ModuleDefinition = {
  id: "fitness",
  label: "Fitness",
  navLabel: "Fitness",
  path: "/fitness",
  accent: "sage",
  page: FitnessPage,
  widgets: [{ id: "fitness-summary", title: "Fitness", component: FitnessWidget }],
};