import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ChevronDown, Columns3, List, Pencil, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  PROJECT_COLORS,
  SMART_VIEWS,
  SORTS,
  defaultsForPath,
  dueDay,
  formatDay,
  isDone,
  localDay,
  parseQuickAdd,
} from '../lib/tasks';
import StatsCards from '../components/StatsCards';
import TaskCard from '../components/TaskCard';
import TaskBoard from '../components/TaskBoard';
import EmptyState from '../components/EmptyState';
import ProjectDialog from '../components/ProjectDialog';

const LAYOUT_KEY = 'taskflow_layout';
const TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
];
const SCOPE_EMPTY = {
  today: { title: 'Nothing due today', description: 'Tasks you add on this page are due today' },
  upcoming: { title: 'Nothing due this week', description: 'Tasks due in the next 7 days show up here' },
  overdue: { title: 'Nothing overdue', description: 'Every deadline so far has been met' },
  project: { title: 'This project is empty', description: 'Tasks you add on this page go into it' },
  tag: { title: 'No tasks with this tag', description: 'Tasks you add on this page get the tag' },
};

function TaskSkeleton() {
  return (
    <ul aria-busy="true" aria-label="Loading tasks" className="divide-y divide-line">
      {[48, 32, 56, 40].map((width) => (
        <li key={width} className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <div className="size-4 shrink-0 animate-pulse rounded-[4px] bg-raised" />
          <div className="h-3 animate-pulse rounded bg-raised" style={{ width: `${width}%` }} />
        </li>
      ))}
    </ul>
  );
}

function FilterSelect({ label, value, onChange, children }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="input h-8 w-auto cursor-pointer appearance-none pr-8"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
    </div>
  );
}

function LayoutToggle({ value, onChange }) {
  return (
    <div role="group" aria-label="Layout" className="flex h-9 rounded-lg border border-line bg-raised p-[3px]">
      {[
        ['list', List, 'List'],
        ['board', Columns3, 'Board'],
      ].map(([id, Icon, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={label}
          onClick={() => onChange(id)}
          className={`flex cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] transition-colors ${
            value === id ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--color-line)]' : 'text-ink-2 hover:text-ink'
          }`}
        >
          <Icon className="size-4" aria-hidden />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

// One page for every list: the smart views (All, Today, Upcoming, Overdue), a project, or a tag.
export default function TasksPage({ view = 'all' }) {
  const { projectId, tag } = useParams();
  const { pathname } = useLocation();
  const { tasks, projects, loading, createTask, toggleDone, deleteTask, openEditor } = useData();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('all');
  const [sort, setSort] = useState('newest');
  const [layout, setLayout] = useState(() => localStorage.getItem(LAYOUT_KEY) ?? 'list');
  const [quickTitle, setQuickTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingProject, setEditingProject] = useState(false);

  const project = projectId ? projects.find((p) => p._id === projectId) : null;
  if (projectId && !loading && !project) {
    return (
      <EmptyState
        title="Project not found"
        description="It may have been deleted"
        action={
          <Link to="/tasks" className="btn btn-secondary">
            Go to all tasks
          </Link>
        }
      />
    );
  }

  const today = localDay();
  const weekEnd = localDay(7);
  const scope =
    view === 'project'
      ? { title: project?.name ?? '', match: (t) => t.project === projectId }
      : view === 'tag'
        ? { title: `#${tag}`, match: (t) => t.tags.includes(tag) }
        : SMART_VIEWS[view];
  const defaults = defaultsForPath(pathname);
  const projectFor = (task) => (view === 'project' ? null : (projects.find((p) => p._id === task.project) ?? null));

  const scoped = tasks.filter((t) => scope.match(t, today, weekEnd));
  const doneCount = scoped.filter(isDone).length;
  const q = query.trim().toLowerCase();
  const filtering = Boolean(q) || priority !== 'all';
  const visible = scoped
    .filter(
      (t) =>
        (layout === 'board' || tab === 'all' || (tab === 'completed') === isDone(t)) &&
        (priority === 'all' || t.priority === priority) &&
        (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.tags.some((x) => x.includes(q))),
    )
    // Finished tasks sink below open ones; the chosen sort orders each group.
    .sort((a, b) => isDone(a) - isDone(b) || SORTS[view === 'upcoming' ? 'due' : sort].compare(a, b));

  const chooseLayout = (next) => {
    setLayout(next);
    localStorage.setItem(LAYOUT_KEY, next);
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    const { title, tags } = parseQuickAdd(quickTitle);
    if (!title) return;
    setAdding(true);
    const created = await createTask({ ...defaults, title, tags: [...new Set([...(defaults.tags ?? []), ...tags])] });
    setAdding(false);
    if (created) setQuickTitle('');
  };

  const clearFilters = () => {
    setQuery('');
    setPriority('all');
  };

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const subtitle =
    {
      all: dateLabel,
      today: `${dateLabel} · ${doneCount} of ${scoped.length} done`,
      upcoming: 'Due in the next 7 days',
      overdue: 'Past their due date and still open',
    }[view] ?? `${scoped.length - doneCount} open · ${doneCount} done`;
  const showStats = ['all', 'project', 'tag'].includes(view);
  const counts = { all: scoped.length, pending: scoped.length - doneCount, completed: doneCount };

  const newTaskButton = (
    <button type="button" onClick={() => openEditor({ defaults })} className="btn btn-secondary">
      New task <kbd className="kbd">N</kbd>
    </button>
  );
  const empty = !tasks.length
    ? { title: 'No tasks yet', description: 'Type one into the field above. Words like #work become tags', action: newTaskButton }
    : !scoped.length
      ? SCOPE_EMPTY[view]
      : filtering
        ? {
            title: q ? `Nothing matches “${query.trim()}”` : `No ${priority.toLowerCase()} priority tasks here`,
            description: 'Try another search or priority',
            action: (
              <button type="button" onClick={clearFilters} className="btn btn-secondary">
                Clear filters
              </button>
            ),
          }
        : tab === 'pending'
          ? { title: 'Nothing pending', description: 'Every task here is done' }
          : { title: 'Nothing completed yet', description: 'Tasks you check off show up here' };

  const groups = view === 'upcoming' ? Object.entries(Object.groupBy(visible, dueDay)).sort(([a], [b]) => a.localeCompare(b)) : null;
  const renderCards = (items) =>
    items.map((task) => (
      <TaskCard
        key={task._id}
        task={task}
        project={projectFor(task)}
        onToggle={toggleDone}
        onEdit={(t) => openEditor({ task: t })}
        onDelete={deleteTask}
      />
    ));

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 text-2xl font-medium text-ink">
            {project && <span className="size-2.5 shrink-0 rounded-full" style={{ background: PROJECT_COLORS[project.color] }} aria-hidden />}
            <span className="truncate">{scope.title}</span>
            {project && (
              <button type="button" onClick={() => setEditingProject(true)} className="icon-btn" aria-label="Edit project">
                <Pencil className="size-4" />
              </button>
            )}
          </h1>
          <p className="mt-1 text-[13px] text-ink-3 tabular-nums">{loading ? ' ' : subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <LayoutToggle value={layout} onChange={chooseLayout} />
          <button type="button" onClick={() => openEditor({ defaults })} className="btn btn-primary hidden lg:inline-flex">
            <Plus className="size-4" />
            New task
            <kbd className="kbd">N</kbd>
          </button>
        </div>
      </header>

      <div className="space-y-4">
        {showStats && (
          <div className="motion-safe:animate-enter">
            <StatsCards stats={{ ...counts, total: scoped.length, rate: scoped.length ? Math.round((doneCount / scoped.length) * 100) : 0 }} loading={loading} />
          </div>
        )}

        <section aria-label="Task list" className="card overflow-hidden @container motion-safe:animate-enter motion-safe:[animation-delay:60ms]">
          <form
            onSubmit={handleQuickAdd}
            className="flex h-12 items-center gap-3 border-b border-line pr-2 pl-4 transition-colors focus-within:border-b-accent sm:pl-5"
          >
            <Plus className="size-4 shrink-0 text-ink-3" aria-hidden />
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              maxLength={120}
              enterKeyHint="done"
              placeholder="Add a task"
              aria-label="Add a task"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            />
            {quickTitle.trim() && (
              <button type="submit" disabled={adding} className="btn btn-secondary h-7 gap-1.5 px-2.5 text-xs">
                Add <kbd className="kbd">↵</kbd>
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditor({ defaults: { ...defaults, title: quickTitle } })}
              className="icon-btn"
              aria-label="Add with details"
              title="Add with details"
            >
              <SlidersHorizontal className="size-4" />
            </button>
          </form>

          <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            {layout === 'list' ? (
              <div role="group" aria-label="Filter by status" className="flex gap-1">
                {TABS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tab === id}
                    onClick={() => setTab(id)}
                    className={`flex h-8 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors sm:flex-none ${
                      tab === id ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {label}
                    <span className="font-mono text-xs font-normal text-ink-3 tabular-nums">{counts[id]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-ink-3">
                <span className="pointer-coarse:hidden">Drag cards between columns, or use their arrows</span>
                <span className="pointer-fine:hidden">Use the arrows on a card to move it</span>
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <div className="relative basis-full sm:w-52 sm:basis-auto">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
                <input
                  id="task-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search tasks"
                  className="input h-8 pr-8 pl-8"
                />
                {!query && <kbd className="kbd pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ink-3">/</kbd>}
              </div>
              <FilterSelect label="Filter by priority" value={priority} onChange={setPriority}>
                <option value="all">Any priority</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </FilterSelect>
              {view !== 'upcoming' && (
                <FilterSelect label="Sort tasks" value={sort} onChange={setSort}>
                  {Object.entries(SORTS).map(([id, { label }]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </FilterSelect>
              )}
            </div>
          </div>

          {loading ? (
            <TaskSkeleton />
          ) : !visible.length && (layout === 'list' || !scoped.length || filtering) ? (
            <EmptyState {...empty} />
          ) : layout === 'board' ? null : groups ? (
            groups.map(([day, items]) => (
              <section
                key={day}
                aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}
                className="border-b border-line last:border-b-0"
              >
                <h2 className="flex h-9 items-center gap-2 border-b border-line bg-raised/40 px-4 text-xs font-medium text-ink-2 sm:px-5">
                  {day === localDay(1) ? 'Tomorrow' : formatDay(day, { weekday: 'long' })}
                  <span className="font-normal text-ink-3">{formatDay(day, { day: 'numeric', month: 'short' })}</span>
                </h2>
                <ul className="divide-y divide-line">{renderCards(items)}</ul>
              </section>
            ))
          ) : (
            <ul className="divide-y divide-line">{renderCards(visible)}</ul>
          )}
        </section>

        {!loading && layout === 'board' && (visible.length > 0 || (scoped.length > 0 && !filtering)) && (
          <TaskBoard tasks={visible} projectFor={projectFor} />
        )}
      </div>

      {editingProject && project && <ProjectDialog project={project} onClose={() => setEditingProject(false)} />}
    </div>
  );
}
