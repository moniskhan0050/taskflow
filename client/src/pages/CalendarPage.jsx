import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useData } from '../context/DataContext';
import { PRIORITY_LEVEL, PROJECT_COLORS, TASK_DRAG_TYPE, dueDay, firstWeekday, formatDay, isDone, localDay, toDayKey } from '../lib/tasks';
import TaskCard from '../components/TaskCard';

const MAX_CHIPS = 3;

// Every day shown for a month ('YYYY-MM'): whole weeks, padded with days from the months around it.
function monthDays(month, weekStart) {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() - weekStart + 7) % 7;
  const weeks = Math.ceil((lead + new Date(y, m, 0).getDate()) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => toDayKey(new Date(y, m - 1, 1 - lead + i)));
}

const shiftMonth = (month, delta) => {
  const [y, m] = month.split('-').map(Number);
  return toDayKey(new Date(y, m - 1 + delta, 1)).slice(0, 7);
};

// Open before done, then by priority.
const dayOrder = (a, b) => isDone(a) - isDone(b) || PRIORITY_LEVEL[b.priority] - PRIORITY_LEVEL[a.priority];

export default function CalendarPage() {
  const { tasks, projects, openEditor, updateTask, toggleDone, deleteTask } = useData();
  const today = localDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [dragId, setDragId] = useState(null);
  const [overDay, setOverDay] = useState(null);

  const weekStart = useMemo(firstWeekday, []);
  const days = useMemo(() => monthDays(month, weekStart), [month, weekStart]);
  const byDay = useMemo(() => {
    const groups = Object.groupBy(tasks.filter(dueDay), dueDay);
    for (const list of Object.values(groups)) list.sort(dayOrder);
    return groups;
  }, [tasks]);

  const projectOf = (task) => projects.find((p) => p._id === task.project) ?? null;
  const dotColor = (task) => PROJECT_COLORS[projectOf(task)?.color] ?? 'var(--color-ink-3)';
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    // 4 Jan 2026 was a Sunday, so +n gives weekday n.
    new Date(2026, 0, 4 + ((weekStart + i) % 7)).toLocaleDateString(undefined, { weekday: 'short' }),
  );
  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const dueThisMonth = tasks.filter((t) => dueDay(t)?.startsWith(month)).length;
  const selectedTasks = byDay[selected] ?? [];

  const goTo = (day) => {
    setSelected(day);
    setMonth(day.slice(0, 7));
  };

  const endDrag = () => {
    setDragId(null);
    setOverDay(null);
  };
  const dropOn = (id, day) => {
    const task = tasks.find((t) => t._id === id);
    if (task && dueDay(task) !== day) updateTask(task, { dueDate: day }, `Moved to ${formatDay(day, { day: 'numeric', month: 'short' })}`);
    endDrag();
  };

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-ink">{monthLabel}</h1>
          <p className="mt-1 text-[13px] text-ink-3 tabular-nums">
            {dueThisMonth} {dueThisMonth === 1 ? 'task' : 'tasks'} due this month
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="icon-btn" aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" onClick={() => goTo(today)} className="btn btn-secondary h-8 px-3">
            Today
          </button>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="icon-btn" aria-label="Next month">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label={monthLabel} className="card overflow-hidden motion-safe:animate-enter">
          <div className="grid grid-cols-7 border-b border-line" aria-hidden>
            {weekdays.map((label) => (
              <div key={label} className="py-2 text-center text-xs text-ink-3">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-line">
            {days.map((day) => {
              const items = byDay[day] ?? [];
              const inMonth = day.startsWith(month);
              const isSelected = day === selected;
              return (
                <div
                  key={day}
                  onClick={() => setSelected(day)}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes(TASK_DRAG_TYPE)) return;
                    e.preventDefault();
                    setOverDay(day);
                  }}
                  onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOverDay(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    dropOn(e.dataTransfer.getData(TASK_DRAG_TYPE), day);
                  }}
                  className={`flex min-h-16 min-w-0 cursor-pointer flex-col gap-1 p-1 transition-colors sm:min-h-28 sm:p-1.5 ${
                    overDay === day
                      ? 'bg-raised shadow-[inset_0_0_0_1.5px_var(--color-accent)]'
                      : isSelected
                        ? 'bg-raised'
                        : inMonth
                          ? 'bg-surface hover:bg-raised/50'
                          : 'bg-canvas'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(day);
                    }}
                    aria-pressed={isSelected}
                    aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${items.length} ${items.length === 1 ? 'task' : 'tasks'}`}
                    className={`grid size-6 shrink-0 cursor-pointer place-items-center self-center rounded-full font-mono text-xs tabular-nums sm:self-start ${
                      day === today
                        ? 'bg-accent font-medium text-on-accent'
                        : isSelected
                          ? 'text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]'
                          : inMonth
                            ? 'text-ink-2'
                            : 'text-ink-3/60'
                    }`}
                  >
                    {Number(day.slice(8))}
                  </button>

                  {items.length > 0 && (
                    <div className="flex justify-center gap-0.5 sm:hidden" aria-hidden>
                      {items.slice(0, MAX_CHIPS).map((t) => (
                        <span key={t._id} className={`size-1.5 rounded-full ${isDone(t) ? 'opacity-40' : ''}`} style={{ background: dotColor(t) }} />
                      ))}
                    </div>
                  )}

                  <ul className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    {items.slice(0, MAX_CHIPS).map((t) => (
                      <li key={t._id} className="min-w-0">
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData(TASK_DRAG_TYPE, t._id);
                            setDragId(t._id);
                          }}
                          onDragEnd={endDrag}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditor({ task: t });
                          }}
                          className={`flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs transition-colors hover:bg-surface ${
                            isDone(t) ? 'text-ink-3 line-through' : 'text-ink-2'
                          } ${dragId === t._id ? 'opacity-40' : ''}`}
                        >
                          <span className="size-1.5 shrink-0 rounded-full" style={{ background: dotColor(t) }} aria-hidden />
                          <span className="truncate">{t.title}</span>
                        </button>
                      </li>
                    ))}
                    {items.length > MAX_CHIPS && <li className="px-1 text-xs text-ink-3">+{items.length - MAX_CHIPS} more</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="day-heading" className="card @container overflow-hidden motion-safe:animate-enter motion-safe:[animation-delay:60ms]">
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div>
              <h2 id="day-heading" className="text-sm font-medium text-ink">
                {selected === today ? 'Today' : formatDay(selected, { weekday: 'long' })}
              </h2>
              <p className="text-xs text-ink-3">{formatDay(selected, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <button type="button" onClick={() => openEditor({ defaults: { dueDate: selected } })} className="btn btn-secondary h-8 px-3">
              <Plus className="size-4" />
              Add task
            </button>
          </header>
          {selectedTasks.length ? (
            <ul className="divide-y divide-line">
              {selectedTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  project={projectOf(task)}
                  onToggle={toggleDone}
                  onEdit={(t) => openEditor({ task: t })}
                  onDelete={deleteTask}
                />
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-[13px] text-ink-3">Nothing due this day</p>
          )}
        </section>
      </div>

      <p className="mt-4 text-xs text-ink-3 pointer-coarse:hidden">Drag a task onto another day to reschedule it</p>
    </div>
  );
}
