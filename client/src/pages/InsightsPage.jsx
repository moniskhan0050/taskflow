import { useMemo, useState } from 'react';
import { useData } from '../context/DataContext';
import { PRIORITIES, PROJECT_COLORS, SMART_VIEWS, firstWeekday, formatDay, isDone, localDay, toDayKey } from '../lib/tasks';
import { PriorityBars } from '../components/TaskCard';

const WEEKS = 12;

const startOfWeek = (date, weekStart) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() - weekStart + 7) % 7));

// Longest and current run of consecutive days with at least one completion. The current run
// still counts if nothing is done yet today, as long as yesterday had something.
function streaks(dayKeys) {
  const days = new Set(dayKeys);
  let best = 0;
  for (const day of days) {
    const [y, m, d] = day.split('-').map(Number);
    if (days.has(toDayKey(new Date(y, m - 1, d - 1)))) continue; // not the start of a run
    let length = 1;
    while (days.has(toDayKey(new Date(y, m - 1, d + length)))) length++;
    best = Math.max(best, length);
  }
  let current = 0;
  let offset = days.has(localDay()) ? 0 : -1;
  while (days.has(localDay(offset))) {
    current++;
    offset--;
  }
  return { current, best };
}

function Figure({ label, value, note, alert }) {
  return (
    <div className="bg-surface p-5">
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className="mt-2 font-mono text-[28px] leading-none font-medium text-ink">{value}</dd>
      <dd className={`mt-2 text-xs ${alert ? 'text-negative' : 'text-ink-3'}`}>{note}</dd>
    </div>
  );
}

// Column chart of completions per week. Single series, so no legend: the title names it.
// The current week is the one mark in the accent and the only one with a printed value.
function WeeklyChart({ weeks }) {
  const max = Math.max(...weeks.map((w) => w.count));
  const step = Math.max(1, Math.ceil(max / 4));
  const ticks = [0, step * 2, step * 4];
  const top = ticks.at(-1);
  const last = weeks.length - 1;

  return (
    <div className="flex gap-2">
      <div className="relative h-48 w-6 shrink-0 font-mono text-[11px] text-ink-3 tabular-nums sm:h-56" aria-hidden>
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(t / top) * 100}%` }}>
            {t}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-48 sm:h-56">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
          ))}
          <ol className="absolute inset-0 flex items-end">
            {weeks.map((w, i) => (
              <li
                key={w.start}
                tabIndex={0}
                aria-label={`Week of ${formatDay(w.start, { day: 'numeric', month: 'long' })}: ${w.count} completed`}
                className="group relative flex h-full flex-1 items-end justify-center px-[3px] outline-none"
              >
                {w.count > 0 && (
                  <div
                    className={`relative w-full max-w-6 rounded-t-[4px] transition-opacity group-hover:opacity-80 ${i === last ? 'bg-accent' : 'bg-chart-muted'}`}
                    style={{ height: `${(w.count / top) * 100}%` }}
                  >
                    {i === last && (
                      <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 font-mono text-[11px] text-ink-2">{w.count}</span>
                    )}
                  </div>
                )}
                {/* Tooltip on hover or keyboard focus; the whole column is the hit target. */}
                <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden rounded-lg border border-line-strong bg-raised px-2.5 py-1.5 text-xs whitespace-nowrap text-ink shadow-[0_8px_24px_rgb(0_0_0/0.16)] group-hover:block group-focus-visible:block">
                  <span className="text-ink-3">Week of {formatDay(w.start, { day: 'numeric', month: 'short' })}</span>
                  <span className="mt-0.5 block font-mono">{w.count} completed</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-2 flex font-mono text-[11px] text-ink-3" aria-hidden>
          {weeks.map((w, i) => (
            <span key={w.start} className="flex flex-1 justify-center whitespace-nowrap">
              {(last - i) % 3 === 0 ? (i === last ? 'This week' : formatDay(w.start, { day: 'numeric', month: 'short' })) : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function WeeklyTable({ weeks }) {
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="border-b border-line text-left text-xs text-ink-3">
          <th className="py-2 font-normal">Week of</th>
          <th className="py-2 text-right font-normal">Completed</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {weeks.toReversed().map((w) => (
          <tr key={w.start}>
            <td className="py-2 text-ink-2">{formatDay(w.start, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
            <td className="py-2 text-right font-mono text-ink tabular-nums">{w.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A thin bar: `share` of the track filled. Used for ranked lists, never as a second chart.
function Meter({ share, accent }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line-strong" aria-hidden>
      <div className={`h-full rounded-full ${accent ? 'bg-accent' : 'bg-chart-muted'}`} style={{ width: `${share * 100}%` }} />
    </div>
  );
}

export default function InsightsPage() {
  const { tasks, projects, loading } = useData();
  const [asTable, setAsTable] = useState(false);

  const insight = useMemo(() => {
    const weekStart = firstWeekday();
    const thisWeek = startOfWeek(new Date(), weekStart);
    const weeks = Array.from({ length: WEEKS }, (_, i) => {
      const start = new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() - (WEEKS - 1 - i) * 7);
      return { start: toDayKey(start), count: 0 };
    });
    const weekIndex = new Map(weeks.map((w, i) => [w.start, i]));

    const doneDays = [];
    for (const t of tasks) {
      if (!isDone(t) || !t.completedAt) continue;
      const at = new Date(t.completedAt);
      doneDays.push(toDayKey(at));
      const i = weekIndex.get(toDayKey(startOfWeek(at, weekStart)));
      if (i !== undefined) weeks[i].count++;
    }

    const open = tasks.filter((t) => !isDone(t));
    const today = localDay();
    const byPriority = PRIORITIES.toReversed().map((p) => ({ priority: p, open: open.filter((t) => t.priority === p).length }));
    const byProject = [
      ...projects.map((p) => ({ id: p._id, name: p.name, color: PROJECT_COLORS[p.color], items: tasks.filter((t) => t.project === p._id) })),
      { id: 'none', name: 'No project', color: 'var(--color-ink-3)', items: tasks.filter((t) => !t.project) },
    ]
      .filter((row) => row.items.length)
      .map((row) => ({ ...row, done: row.items.filter(isDone).length, total: row.items.length }))
      .sort((a, b) => b.total - b.done - (a.total - a.done));

    return {
      weeks,
      thisWeek: weeks.at(-1).count,
      lastWeek: weeks.at(-2).count,
      streak: streaks(doneDays),
      doneTotal: tasks.length - open.length,
      overdue: open.filter((t) => SMART_VIEWS.overdue.match(t, today)).length,
      byPriority,
      byProject,
    };
  }, [tasks, projects]);

  const change = insight.thisWeek - insight.lastWeek;
  const rate = tasks.length ? Math.round((insight.doneTotal / tasks.length) * 100) : 0;
  const maxOpen = Math.max(1, ...insight.byPriority.map((p) => p.open));
  const unit = (n) => (n === 1 ? 'day' : 'days');
  const anyCompleted = insight.weeks.some((w) => w.count > 0);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6">
        <h1 className="text-2xl font-medium text-ink">Insights</h1>
        <p className="mt-1 text-[13px] text-ink-3">
          {loading ? ' ' : `From your ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}, last ${WEEKS} weeks`}
        </p>
      </header>

      <div className="space-y-4">
        <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-line motion-safe:animate-enter lg:grid-cols-4">
          <Figure
            label="Done this week"
            value={loading ? '–' : insight.thisWeek}
            note={change === 0 ? 'Same as last week' : `${change > 0 ? '+' : '−'}${Math.abs(change)} vs last week`}
          />
          <Figure
            label="Streak"
            value={
              loading ? (
                '–'
              ) : (
                <>
                  {insight.streak.current}
                  <span className="ml-1.5 font-sans text-sm font-normal text-ink-3">{unit(insight.streak.current)}</span>
                </>
              )
            }
            note={`Best ${insight.streak.best} ${unit(insight.streak.best)}`}
          />
          <Figure label="Completion" value={loading ? '–' : `${rate}%`} note={`${insight.doneTotal} of ${tasks.length} tasks done`} />
          <Figure
            label="Overdue"
            value={loading ? '–' : insight.overdue}
            note={insight.overdue ? 'Open and past their due date' : 'Nothing past due'}
            alert={insight.overdue > 0}
          />
        </dl>

        <section aria-labelledby="weekly-title" className="card p-5 motion-safe:animate-enter motion-safe:[animation-delay:60ms]">
          <header className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 id="weekly-title" className="text-sm font-medium text-ink">
                Tasks completed per week
              </h2>
              <p className="mt-0.5 text-xs text-ink-3">This week in amber, by the day you checked them off</p>
            </div>
            <button type="button" aria-pressed={asTable} onClick={() => setAsTable(!asTable)} className="btn btn-secondary h-8 px-3">
              {asTable ? 'Show chart' : 'Show table'}
            </button>
          </header>
          {asTable ? (
            <WeeklyTable weeks={insight.weeks} />
          ) : (
            <div className="relative">
              <WeeklyChart weeks={insight.weeks} />
              {!loading && !anyCompleted && (
                <p className="absolute inset-x-0 top-1/3 text-center text-[13px] text-ink-3">Check off a task and it shows up here</p>
              )}
            </div>
          )}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section aria-labelledby="priority-title" className="card p-5 motion-safe:animate-enter motion-safe:[animation-delay:120ms]">
            <h2 id="priority-title" className="text-sm font-medium text-ink">
              Open tasks by priority
            </h2>
            <ul className="mt-5 space-y-4">
              {insight.byPriority.map(({ priority, open }) => (
                <li key={priority}>
                  <div className="mb-2 flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 text-ink-2">
                      <PriorityBars priority={priority} />
                      {priority}
                    </span>
                    <span className="font-mono text-ink tabular-nums">{open}</span>
                  </div>
                  <Meter share={open / maxOpen} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="project-title" className="card p-5 motion-safe:animate-enter motion-safe:[animation-delay:120ms]">
            <h2 id="project-title" className="text-sm font-medium text-ink">
              Progress by project
            </h2>
            {insight.byProject.length ? (
              <ul className="mt-5 space-y-4">
                {insight.byProject.map((row) => (
                  <li key={row.id}>
                    <div className="mb-2 flex items-center justify-between gap-3 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2 text-ink-2">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: row.color }} aria-hidden />
                        <span className="truncate">{row.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-ink tabular-nums">
                        {row.done}/{row.total}
                        <span className="sr-only"> done</span>
                      </span>
                    </div>
                    <Meter share={row.done / row.total} accent />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 text-[13px] text-ink-3">Add tasks to see how each project is moving</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
