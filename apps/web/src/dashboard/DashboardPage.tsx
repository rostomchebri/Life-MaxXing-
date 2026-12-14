import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@life-maxxing/ui";
import { tr, trCurrency, useI18n } from "../lib/i18n";
import { useAuth } from "../lib/auth";
import { useWealthSummary, useWealthSnapshots } from "../modules/wealth/api";
import { useHabitLogs, useHabits, useHabitsSummary } from "../modules/habits/api";
import { useGoalsSummary } from "../modules/goals/api";
import { useFitnessSummary } from "../modules/fitness/api";
import { useTravelSummary } from "../modules/travel/api";
import { apiRequest } from "../lib/api-client";
import { useToast } from "../app/ToastProvider";

function pct(part: number, total: number) {
  return total > 0 ? Math.min(100, Math.max(0, Math.round((part / total) * 100))) : 0;
}
function fmtMoney(value: number | null | undefined, currency = "USD") {
  return trCurrency(value, currency);
}

function ModuleRow({
  to,
  color,
  name,
  metric,
  progress,
  loading,
  error,
}: {
  to: string;
  color: string;
  name: string;
  metric: string;
  progress: number;
  loading?: boolean;
  error?: boolean;
}) {
  return (
    <Link to={to} className="module-row" aria-label={`${tr("Open")} ${name}`}>
      <span className="module-row__dot" style={{ background: color }} aria-hidden="true" />
      <span className="module-row__name">{name}</span>
      <span className="module-row__metric">
        {loading ? <Skeleton className="h-4 w-20" /> : error ? tr("Unavailable") : metric}
      </span>
      <span className="module-row__track" aria-hidden="true">
        <span className="module-row__fill" style={{ width: `${loading || error ? 0 : progress}%`, background: color }} />
      </span>
      <span className="module-row__pct">{loading || error ? "—" : `${progress}%`}</span>
    </Link>
  );
}

function NetWorthHero() {
  const { formatDate } = useI18n();
  const summary = useWealthSummary();
  const snapshots = useWealthSnapshots();
  const currency = summary.data?.data.currency ?? "USD";
  const currentNetWorth = summary.data?.data.netWorth ?? null;

  const points = useMemo(() => {
    const raw = [...(snapshots.data?.data ?? [])]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-12);
    return raw.map((s) => ({
      id: s.id,
      date: s.date,
      amount: s.amount,
      label: formatDate(s.date, { month: "short", year: "2-digit" }),
      longLabel: formatDate(s.date, { month: "long", year: "numeric" }),
    }));
  }, [snapshots.data, formatDate]);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  useEffect(() => { setActiveIndex(points.length ? points.length - 1 : null); }, [points.length]);

  const active = activeIndex != null && points[activeIndex] ? points[activeIndex] : null;
  const displayValue = active ? active.amount : currentNetWorth;
  const displayLabel = active ? active.longLabel : tr("Latest snapshot");

  const chart = useMemo(() => {
    const w = 720;
    const h = 220;
    const padX = 8;
    const padY = 20;
    if (points.length < 2) return { w, h, line: "", area: "", coords: [] as { x: number; y: number }[], padX, padY };
    const values = points.map((p) => p.amount);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const coords = points.map((p, i) => {
      const x = padX + (i / (points.length - 1)) * (w - padX * 2);
      const y = padY + (1 - (p.amount - min) / range) * (h - padY * 2);
      return { x, y };
    });
    const line = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
    const area = `${line} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(h - padY).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(h - padY).toFixed(1)} Z`;
    return { w, h, line, area, coords, padX, padY };
  }, [points]);

  const onScrub = (clientX: number, rect: DOMRect) => {
    if (!points.length) return;
    const x = clamp01((clientX - rect.left) / rect.width);
    const idx = Math.round(x * (points.length - 1));
    setActiveIndex(idx);
  };
  function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setDrawn(true), 60); return () => window.clearTimeout(t); }, []);

  return (
    <section className="nw-hero" aria-label={tr("Net worth")}>
      <div className="nw-hero__head">
        <div>
          <p className="nw-hero__eyebrow">{tr("Net worth")}</p>
          <p className="nw-hero__value" aria-live="polite">
            {summary.isLoading ? "—" : summary.isError ? "—" : fmtMoney(displayValue, currency)}
          </p>
          <p className="nw-hero__meta">
            {summary.isError ? tr("Unavailable") : displayLabel}
          </p>
        </div>
        <div className="nw-hero__delta">
          <span className="nw-hero__delta-label">{tr("Net worth over time")}</span>
        </div>
      </div>

      {snapshots.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : points.length < 2 ? (
        <div className="nw-hero__empty">
          <p>{tr("No snapshots yet. Add one in Wealth to see your trend.")}</p>
          <Link className="inline-link" to="/wealth">{tr("Open Wealth")}</Link>
        </div>
      ) : (
        <div className="nw-chart">
          <div
            className="nw-chart__plot"
            onMouseMove={(e) => onScrub(e.clientX, e.currentTarget.getBoundingClientRect())}
            onMouseLeave={() => setActiveIndex(points.length - 1)}
            onTouchMove={(e) => {
              const touch = e.touches[0];
              if (touch) onScrub(touch.clientX, e.currentTarget.getBoundingClientRect());
            }}
          >
            <svg viewBox={`0 0 ${chart.w} ${chart.h}`} preserveAspectRatio="none" role="img" aria-label={tr("Net worth over time")}>
              <defs>
                <linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--wealth)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--wealth)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={chart.area} fill="url(#nwFill)" />
              <path
                d={chart.line}
                fill="none"
                stroke="var(--wealth)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                style={{
                  strokeDasharray: 1,
                  strokeDashoffset: drawn ? 0 : 1,
                  transition: "stroke-dashoffset 900ms cubic-bezier(0.2,0.8,0.2,1)",
                }}
              />
              {chart.coords.map((c, i) => (
                <g key={points[i]!.id}>
                  <line x1={c.x} y1={20} x2={c.x} y2={chart.h - 20} stroke="var(--line)" strokeDasharray="3 6" opacity={i === activeIndex ? 1 : 0} />
                  <circle cx={c.x} cy={c.y} r={i === activeIndex ? 5 : 0} fill="var(--wealth)" />
                  <circle cx={c.x} cy={c.y} r={i === activeIndex ? 9 : 0} fill="var(--wealth)" opacity="0.14" />
                </g>
              ))}
            </svg>
          </div>
          <div className="nw-chart__months" aria-hidden="true">
            {points.map((p, i) => (
              <span key={p.id} className={`nw-chart__month ${i === activeIndex ? "is-active" : ""}`}>{p.label}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function TodayHabits() {
  const habits = useHabits();
  const logs = useHabitLogs();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const activeHabits = (habits.data?.data ?? []).filter((h) => h.active);
  const today = new Date();
  const todayStr = today.toDateString();

  const completedIds = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs.data?.data ?? []) {
      if (log.completed && new Date(log.date).toDateString() === todayStr) set.add(log.habitId);
    }
    return set;
  }, [logs.data, todayStr]);

  const toggle = async (habitId: string) => {
    if (pending[habitId]) return;
    const nextCompleted = !completedIds.has(habitId);
    setPending((p) => ({ ...p, [habitId]: true }));

    // optimistic: patch logs cache
    type HabitLog = { id: string; habitId: string; date: string; completed: boolean };
    type LogsResponse = { data: HabitLog[] };
    const key = ["habits", "logs"] as const;
    const previous = queryClient.getQueryData<LogsResponse>(key);
    queryClient.setQueryData<LogsResponse>(key, (old) => {
      const data = [...(old?.data ?? [])];
      const idx = data.findIndex((l) => l.habitId === habitId && new Date(l.date).toDateString() === todayStr);
      const existing = idx >= 0 ? data[idx] : undefined;
      if (existing) data[idx] = { ...existing, completed: nextCompleted };
      else data.unshift({ id: `optimistic-${habitId}`, habitId, date: new Date().toISOString(), completed: nextCompleted });
      return { ...(old ?? { data: [] }), data };
    });

    try {
      await apiRequest("/api/v1/habits/logs", {
        method: "POST",
        body: JSON.stringify({ habitId, date: new Date().toISOString(), completed: nextCompleted }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["habits"] }),
      ]);
    } catch {
      queryClient.setQueryData(key, previous);
      toast.error(tr("Request failed"));
    } finally {
      setPending((p) => { const n = { ...p }; delete n[habitId]; return n; });
    }
  };

  return (
    <section className="today-habits" aria-label={tr("Today's habits")}>
      <div className="today-habits__head">
        <div>
          <p className="section-eyebrow">{tr("Habits")}</p>
          <h2 className="section-title">{tr("Today's habits")}</h2>
        </div>
        <Link className="inline-link" to="/habits">{tr("Open Habits")}</Link>
      </div>

      {habits.isLoading ? (
        <div className="today-habits__list">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : habits.isError ? (
        <p className="empty-state">{tr("Unavailable")}</p>
      ) : activeHabits.length === 0 ? (
        <p className="empty-state">{tr("No habits due today.")}</p>
      ) : (
        <ul className="today-habits__list">
          {activeHabits.map((habit) => {
            const done = completedIds.has(habit.id);
            return (
              <li key={habit.id}>
                <button
                  type="button"
                  className={`habit-check ${done ? "is-done" : ""}`}
                  onClick={() => void toggle(habit.id)}
                  aria-pressed={done}
                  aria-label={done ? tr("Mark {name} incomplete").replace("{name}", habit.name) : tr("Mark {name} complete").replace("{name}", habit.name)}
                  disabled={!!pending[habit.id]}
                >
                  <span className="habit-check__box" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="habit-check__svg">
                      <circle cx="12" cy="12" r="9" className="habit-check__circle" />
                      <path d="M7 12.5l3.2 3.2L17.5 8.8" className="habit-check__tick" />
                    </svg>
                  </span>
                  <span className="habit-check__name">{habit.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { formatDate } = useI18n();
  const wealth = useWealthSummary();
  const habitsSummary = useHabitsSummary();
  const goals = useGoalsSummary();
  const fitness = useFitnessSummary();
  const travel = useTravelSummary();

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = formatDate(new Date(), { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  const habitProgress = habitsSummary.data ? pct(habitsSummary.data.data.completedToday, habitsSummary.data.data.active) : 0;
  const goalProgress = goals.data ? pct(goals.data.data.completedMilestones, goals.data.data.totalMilestones) : 0;
  const fitnessMetric = fitness.data ? `${fitness.data.data.workouts} ${tr("Workouts").toLowerCase()}` : "—";
  const travelMetric = travel.data ? `${travel.data.data.countries} ${tr("Countries visited").toLowerCase()}` : "—";

  return (
    <div className="page-stack dashboard-page">
      <header className="dash-header">
        <div>
          <p className="dash-header__eyebrow">{tr("Dashboard")}</p>
          <p className="dash-header__date">{dateLabel}</p>
          <h1 className="page-title">
            {tr(greeting)}{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="page-subtitle">{tr("A clear view of your year.")}</p>
        </div>
      </header>

      <NetWorthHero />

      <section className="module-rows" aria-label={tr("Modules")}>
        <p className="section-eyebrow">{tr("Overview")}</p>
        <div className="module-rows__list">
          <ModuleRow to="/wealth" color="var(--wealth)" name={tr("Wealth")} loading={wealth.isLoading} error={wealth.isError}
            metric={wealth.data?.data.netWorth != null ? fmtMoney(wealth.data.data.netWorth, wealth.data.data.currency) : tr("No data yet")}
            progress={wealth.data?.data.netWorth != null ? 100 : 0} />
          <ModuleRow to="/fitness" color="var(--fitness)" name={tr("Fitness")} loading={fitness.isLoading} error={fitness.isError}
            metric={fitnessMetric} progress={fitness.data ? Math.min(100, fitness.data.data.workouts * 10) : 0} />
          <ModuleRow to="/habits" color="var(--habits)" name={tr("Habits")} loading={habitsSummary.isLoading} error={habitsSummary.isError}
            metric={habitsSummary.data ? `${habitsSummary.data.data.completedToday}/${habitsSummary.data.data.active} ${tr("completed today")}` : "—"}
            progress={habitProgress} />
          <ModuleRow to="/goals" color="var(--goals)" name={tr("Goals")} loading={goals.isLoading} error={goals.isError}
            metric={goals.data ? `${goals.data.data.completedMilestones}/${goals.data.data.totalMilestones} ${tr("milestones")}` : "—"}
            progress={goalProgress} />
          <ModuleRow to="/travel" color="var(--travel)" name={tr("Travel")} loading={travel.isLoading} error={travel.isError}
            metric={travelMetric} progress={travel.data ? Math.min(100, travel.data.data.countries * 10) : 0} />
        </div>
      </section>

      <TodayHabits />
    </div>
  );
}
