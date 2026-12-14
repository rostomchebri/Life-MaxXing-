import { useEffect, useMemo, useState, type FormEvent } from "react";
import { tr, trDate } from "../../lib/i18n";
import { Badge, Button, Card, Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Progress } from "@life-maxxing/ui";
import { PageHeader } from "../../components/PageHeader";
import { SectionError } from "../../components/SectionError";
import { StatCard } from "../../components/StatCard";
import { useToast } from "../../app/ToastProvider";
import type { ModuleDefinition } from "../types";
import {
  useCreateGoal,
  useCreateMilestone,
  useDeleteGoal,
  useDeleteMilestone,
  useGoals,
  useGoalsSummary,
  useToggleMilestone,
  useUpdateGoal,
  type Goal,
} from "./api";

function GoalsWidget() {
  const summary = useGoalsSummary();
  if (summary.isError) return <Card><SectionError message={tr("Could not load goals.")} onRetry={() => void summary.refetch()} /></Card>;
  const s = summary.data?.data;
  const label = s ? `${s.completedMilestones}/${s.totalMilestones}` : "—";
  return (
    <Card>
      <StatCard
        label={tr("Goals")}
        value={label}
        delta={`${s?.active ?? 0} ${tr("active")}`}
        accent="champagne"
        loading={summary.isLoading}
      />
    </Card>
  );
}

function GoalsPage() {
  const toast = useToast();
  const summary = useGoalsSummary();
  const goals = useGoals();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();
  const createMilestone = useCreateMilestone();
  const toggleMilestone = useToggleMilestone();
  const deleteMilestone = useDeleteMilestone();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [editDraft, setEditDraft] = useState({ title: "", description: "", targetDate: "", status: "active" });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (editGoal) setEditDraft({ title: editGoal.title, description: editGoal.description ?? "", targetDate: editGoal.targetDate ? new Date(editGoal.targetDate).toISOString().slice(0, 10) : "", status: editGoal.status || "active" });
  }, [editGoal]);

  const anyError = summary.isError || goals.isError;
  const list = goals.data?.data ?? [];
  const totals = useMemo(() => {
    const total = list.reduce((n, g) => n + (g.milestones?.length ?? 0), 0);
    const done = list.reduce((n, g) => n + (g.milestones?.filter((m) => m.completed).length ?? 0), 0);
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [list]);

  async function onCreateGoal(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await createGoal.mutateAsync({
      title: title.trim(),
      ...(description ? { description } : {}),
      ...(targetDate ? { targetDate: new Date(targetDate).toISOString() } : {}),
      status: "active",
    });
    toast.success(tr("Goal added"));
    setTitle(""); setDescription(""); setTargetDate("");
  }

  async function onCreateMilestone(goalId: string) {
    const t = (milestoneDrafts[goalId] ?? "").trim();
    if (!t) return;
    await createMilestone.mutateAsync({ goalId, title: t });
    toast.success(tr("Milestone added"));
    setMilestoneDrafts((d) => ({ ...d, [goalId]: "" }));
  }

  async function onSaveGoal(e: FormEvent) {
    e.preventDefault();
    if (!editGoal) return;
    if (!editDraft.title.trim()) { setFormError(tr("Title is required.")); return; }
    setFormError(null);
    await updateGoal.mutateAsync({ id: editGoal.id, title: editDraft.title.trim(), description: editDraft.description || null, targetDate: editDraft.targetDate ? new Date(editDraft.targetDate).toISOString() : null, status: editDraft.status });
    toast.success(tr("Goal updated"));
    setEditGoal(null);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={tr("Goals")}
        title={tr("Objectives & milestones")}
        lead={tr("Define goals, break them into milestones, and track completion.")}
      />

      {anyError ? <SectionError message={tr("Some goal data could not be loaded.")} onRetry={() => { void summary.refetch(); void goals.refetch(); }} /> : null}

      <section className="stats-grid" aria-label={tr("Goal metrics")}>
        <StatCard label={tr("Active goals")} value={`${summary.data?.data.active ?? 0}`} delta={tr("In progress")} accent="champagne" loading={summary.isLoading} />
        <StatCard label={tr("Milestones")} value={`${summary.data?.data.completedMilestones ?? totals.done}/${summary.data?.data.totalMilestones ?? totals.total}`} delta={tr("Completed")} accent="champagne" loading={summary.isLoading} />
        <StatCard label={tr("Progress")} value={totals.total ? `${totals.pct}%` : "—"} delta={tr("Across milestones")} accent="champagne" />
      </section>

      <Card>
        <h2>{tr("Create goal")}</h2>
        <form onSubmit={onCreateGoal} className="form-grid">
          <Input placeholder={tr("Goal title")} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          <Input placeholder={tr("Description (optional)")} value={description} onChange={(e) => setDescription(e.target.value)} className="form-span-all" />
          <div className="form-span-all"><Button type="submit" disabled={createGoal.isPending}>{tr("Add goal")}</Button></div>
        </form>
      </Card>

      <section className="section-stack" aria-label={tr("Goals")}>
        {goals.isLoading ? (
          <Card className="empty-state"><div className="ui-skeleton animate-pulse h-24 w-full" aria-hidden /></Card>
        ) : (list.length ? list.map((g) => {
          const ms = g.milestones ?? [];
          const done = ms.filter((m) => m.completed).length;
          const pct = ms.length ? Math.round((done / ms.length) * 100) : 0;
          return (
            <Card key={g.id} className="ui-card--row space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2>{g.title}</h2>
                    <Badge accent="champagne">{g.status}</Badge>
                  </div>
                  {g.description ? <p className="text-sm text-limestone mt-1">{g.description}</p> : null}
                  <p className="text-xs text-limestone mt-1">
                    {g.targetDate ? `${tr("Target")} ${trDate(g.targetDate)}` : tr("No target date")} · {done}/{ms.length} {tr("milestones")}</p>
                </div>
                <div className="flex items-center gap-1"><Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setFormError(null); setEditGoal(g); }}>{tr("Edit")}</Button><Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteGoal.isPending} onClick={() => void deleteGoal.mutateAsync(g.id).then(() => toast.success(tr("Goal deleted")))}>{tr("Delete")}</Button></div>
              </div>
              {ms.length ? <Progress value={done} max={ms.length} /> : null}
              <div className="space-y-2">
                {ms.length ? ms.map((m) => (
                  <div key={m.id} className="glass-row">
                    <button
                      className="text-left flex items-center gap-2 min-w-0 flex-1"
                      onClick={() => void toggleMilestone.mutateAsync({ id: m.id, completed: !m.completed }).then(() => toast.success(m.completed ? tr("Milestone reopened") : tr("Milestone completed")))}
                      disabled={toggleMilestone.isPending}
                    >
                      <span className={`milestone-check${m.completed ? " is-complete" : ""}`} aria-hidden />
                      <span className={`text-sm ${m.completed ? "text-limestone line-through" : "text-ivory"}`}>{m.title}</span>
                    </button>
                    <Button variant="ghost" className="px-2 py-1 text-xs" disabled={deleteMilestone.isPending} onClick={() => void deleteMilestone.mutateAsync(m.id).then(() => toast.success(tr("Milestone removed")))}>{tr("Remove")}</Button>
                  </div>
                )) : <p className="text-sm text-limestone">{tr("No milestones yet. Break this goal into steps.")}</p>}
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder={tr("New milestone")}
                  value={milestoneDrafts[g.id] ?? ""}
                  onChange={(e) => setMilestoneDrafts((d) => ({ ...d, [g.id]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void onCreateMilestone(g.id); } }}
                />
                <Button variant="secondary" disabled={createMilestone.isPending} onClick={() => void onCreateMilestone(g.id)}>{tr("Add")}</Button>
              </div>
              {ms.length ? <p className="text-xs text-limestone">{pct}% complete</p> : null}
            </Card>
          );
        }) : <Card className="empty-state">{tr("No goals yet. Create a goal to start tracking milestones and progress.")}</Card>)}
      </section>

      <Dialog open={!!editGoal} onOpenChange={(o) => { if (!o) { setEditGoal(null); setFormError(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tr("Edit goal")}</DialogTitle><DialogDescription>{tr("Update goal details.")}</DialogDescription></DialogHeader>
          {formError ? <p className="text-sm text-terracotta mb-2">{formError}</p> : null}
          <form onSubmit={onSaveGoal} className="section-stack">
            <Input value={editDraft.title} onChange={(e) => setEditDraft((d) => ({ ...d, title: e.target.value }))} placeholder={tr("Title")} />
            <Input value={editDraft.description} onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))} placeholder={tr("Description (optional)")} />
            <div className="form-grid">
              <Input type="date" value={editDraft.targetDate} onChange={(e) => setEditDraft((d) => ({ ...d, targetDate: e.target.value }))} />
              <select value={editDraft.status} onChange={(e) => setEditDraft((d) => ({ ...d, status: e.target.value }))} className="ui-input">
                <option value={"active"}>{tr("Active")}</option><option value="completed">{tr("Completed")}</option><option value="paused">{tr("Paused")}</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <DialogClose asChild><Button type="button" variant="secondary" onClick={() => setEditGoal(null)}>{tr("Cancel")}</Button></DialogClose>
              <Button type="submit" disabled={updateGoal.isPending}>{updateGoal.isPending ? tr("Saving...") : tr("Save changes")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const goalsModule: ModuleDefinition = {
  id: "goals",
  label: "Goals",
  navLabel: "Goals",
  path: "/goals",
  accent: "champagne",
  page: GoalsPage,
  widgets: [{ id: "goals-summary", title: "Goals", component: GoalsWidget }],
};
