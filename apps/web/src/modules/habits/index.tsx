import { useEffect, useState, type FormEvent } from "react";
import { tr, trDate } from "../../lib/i18n";
import { Badge, Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Progress, Skeleton } from "@life-maxxing/ui";
import { PageHeader } from "../../components/PageHeader";
import { SectionError } from "../../components/SectionError";
import { StatCard } from "../../components/StatCard";
import { useToast } from "../../app/ToastProvider";
import type { ModuleDefinition } from "../types";
import { useCreateHabit, useDeleteHabit, useHabits, useHabitsSummary, useToggleHabitLog, useUpdateHabit, type Habit } from "./api";

function todayIso() { const d = new Date(); d.setHours(0,0,0,0); return d.toISOString(); }
function isSameDay(a: string, b: Date) { const da = new Date(a); return da.getFullYear()===b.getFullYear() && da.getMonth()===b.getMonth() && da.getDate()===b.getDate(); }

function HabitsWidget() {
  const summary = useHabitsSummary();
  if (summary.isError) return <Card><SectionError message={tr("Could not load habits.")} onRetry={() => void summary.refetch()} /></Card>;
  return (
    <Card>
      <StatCard label={tr("Habits")} value={`${summary.data?.data.completedToday ?? 0}/${summary.data?.data.active ?? 0}`} delta={tr("Today")} accent="terracotta" loading={summary.isLoading} />
    </Card>
  );
}

function HabitsPage() {
  const toast = useToast();
  const summary = useHabitsSummary();
  const habits = useHabits();
  const createHabit = useCreateHabit();
  const updateHabit = useUpdateHabit();
  const deleteHabit = useDeleteHabit();
  const toggleLog = useToggleHabitLog();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [editHabit, setEditHabit] = useState<Habit | null>(null);
  const [editDraft, setEditDraft] = useState({ name: "", description: "", active: true });
  const [formError, setFormError] = useState<string | null>(null);
  const today = new Date();
  const anyError = summary.isError || habits.isError;

  useEffect(() => {
    if (editHabit) setEditDraft({ name: editHabit.name, description: editHabit.description ?? "", active: editHabit.active });
  }, [editHabit]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await createHabit.mutateAsync({ name: name.trim(), ...(desc ? { description: desc } : {}), active: true });
    toast.success(tr("Habit added"));
    setName(""); setDesc("");
  }

  async function onSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editHabit) return;
    if (!editDraft.name.trim()) { setFormError(tr("Name is required.")); return; }
    setFormError(null);
    await updateHabit.mutateAsync({ id: editHabit.id, name: editDraft.name.trim(), description: editDraft.description || null, active: editDraft.active });
    toast.success(tr("Habit updated"));
    setEditHabit(null);
  }

  const active = habits.data?.data.filter((h) => h.active) ?? [];
  const completedToday = active.filter((h) => (h.logs ?? []).some((l) => l.completed && isSameDay(l.date, today))).length;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={tr("Habits")}
        title={tr("Routines & consistency")}
        lead={tr("Daily check-ins, streaks, and weekly consistency.")}
      />

      {anyError ? <SectionError message={tr("Some habit data could not be loaded.")} onRetry={() => { void summary.refetch(); void habits.refetch(); }} /> : null}

      <section className="stats-grid" aria-label={tr("Habit metrics")}>
        <StatCard label={tr("Active habits")} value={`${summary.data?.data.active ?? 0}`} delta={tr("Tracked")} accent="terracotta" loading={summary.isLoading} />
        <StatCard label={tr("Completed today")} value={`${summary.data?.data.completedToday ?? completedToday}`} delta={tr("Check-ins")} accent="terracotta" loading={summary.isLoading} />
        <StatCard label={tr("Streak")} value={`${summary.data?.data.streak ?? 0}`} delta={tr("Days (approx)")} accent="terracotta" loading={summary.isLoading} />
      </section>

      <Card className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-xl">{tr("Today")}</h2><Badge accent="terracotta">{active.length ? `${completedToday}/${active.length}` : "0/0"}</Badge></div>
        {active.length ? <Progress value={completedToday} max={Math.max(active.length, 1)} /> : null}
        <form onSubmit={onCreate} className="form-grid">
          <Input placeholder={tr("Habit name")} value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder={tr("Description (optional)")} value={desc} onChange={(e) => setDesc(e.target.value)} className="form-span-all" />
          <div className="form-span-all"><Button type="submit" disabled={createHabit.isPending}>{tr("Add habit")}</Button></div>
        </form>
        <div className="space-y-2">
          {habits.isLoading ? <Skeleton className="h-12 w-full" /> : (active.length ? active.map((h) => {
            const done = (h.logs ?? []).some((l) => l.completed && isSameDay(l.date, today));
            return (
              <div key={h.id} className="flex items-center justify-between border border-line rounded-[8px] px-3 py-3 gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-ivory">{h.name}</p>
                  {h.description ? <p className="text-xs text-limestone truncate">{h.description}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant={done ? "primary" : "secondary"} className="px-3 py-1.5 text-xs" disabled={toggleLog.isPending} onClick={() => void toggleLog.mutateAsync({ habitId: h.id, date: todayIso(), completed: !done }).then(() => toast.success(done ? tr("Check-in removed") : tr("Checked in")))}>
                    {done ? tr("Done") : tr("Check in")}
                  </Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditHabit(h); }}>{tr("Edit")}</Button>
                  <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteHabit.isPending} onClick={() => void deleteHabit.mutateAsync(h.id).then(() => toast.success(tr("Habit deleted")))}>{tr("Delete")}</Button>
                </div>
              </div>
            );
          }) : <p className="text-sm text-limestone">{tr("No habits yet. Create a routine to start tracking consistency.")}</p>)}
        </div>
      </Card>

      <Card className="section-stack">
        <h2 className="text-xl">{tr("Recent activity")}</h2>
        <div className="week-grid">
          {Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(); d.setDate(d.getDate() - (6 - i)); d.setHours(0,0,0,0);
            const count = (habits.data?.data ?? []).flatMap((h) => h.logs ?? []).filter((l) => l.completed && isSameDay(l.date, d)).length;
            return (
              <div key={i} className="border border-line rounded-[8px] p-2 text-center">
                <p className="text-[11px] text-limestone">{trDate(d, { weekday: "short" })}</p>
                <p className="font-mono tabular-nums text-sm text-ivory mt-1">{count}</p>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-limestone">{tr("Weekly view shows completed check-ins per day (from recent logs).")}</p>
      </Card>

      <Dialog open={!!editHabit} onOpenChange={(o) => { if (!o) { setEditHabit(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit habit")}</DialogTitle><DialogDescription>{tr("Update habit details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveEdit} className="section-stack">
            <Input value={editDraft.name} onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))} placeholder={tr("Name")} />
            <Input value={editDraft.description} onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))} placeholder={tr("Description (optional)")} />
            <label className="flex items-center gap-2 text-sm text-limestone"><input type="checkbox" className="ui-checkbox" checked={editDraft.active} onChange={(e) => setEditDraft((d) => ({ ...d, active: e.target.checked }))} />{tr("Active")}</label>
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditHabit(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateHabit.isPending}>{updateHabit.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const habitsModule: ModuleDefinition = {
  id: "habits",
  label: "Habits",
  navLabel: "Habits",
  path: "/habits",
  accent: "terracotta",
  page: HabitsPage,
  widgets: [{ id: "habits-summary", title: "Habits", component: HabitsWidget }],
};