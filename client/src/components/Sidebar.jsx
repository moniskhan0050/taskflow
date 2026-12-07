import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { CalendarCheck, CalendarClock, CalendarDays, ChartColumn, CircleAlert, Hash, ListTodo, LogOut, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { PROJECT_COLORS, SMART_VIEWS, initials, isDone, localDay } from '../lib/tasks';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

const itemClass = ({ isActive }) =>
  `flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors ${
    isActive ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-2 hover:bg-raised/60 hover:text-ink'
  }`;

function NavItem({ to, icon: Icon, color, label, count, alert }) {
  return (
    <NavLink to={to} end className={itemClass}>
      <span className="grid size-4 shrink-0 place-items-center text-ink-3" aria-hidden>
        {Icon ? <Icon className="size-4" /> : <span className="size-2 rounded-full" style={{ background: color }} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count > 0 && (
        <span className={`font-mono text-xs tabular-nums ${alert ? 'text-negative' : 'text-ink-3'}`}>
          {count}
          <span className="sr-only"> open</span>
        </span>
      )}
    </NavLink>
  );
}

function Group({ label, action, children }) {
  return (
    <div>
      {label && (
        <div className="mb-1 flex h-7 items-center justify-between pl-2.5">
          <h2 className="text-xs font-medium text-ink-3">{label}</h2>
          {action}
        </div>
      )}
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function NewProjectForm({ onDone }) {
  const { projects, createProject } = useData();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const colors = Object.keys(PROJECT_COLORS);
  const color = colors[(projects.length + 1) % colors.length]; // cycles, starting after slate

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return onDone();
    const project = await createProject({ name: name.trim(), color });
    if (project) {
      onDone();
      navigate(`/projects/${project._id}`);
    }
  };

  return (
    <form onSubmit={submit} className="flex h-8 items-center gap-2.5 rounded-lg bg-raised px-2.5 shadow-[inset_0_0_0_1px_var(--color-accent)]">
      <span className="grid size-4 place-items-center" aria-hidden>
        <span className="size-2 rounded-full" style={{ background: PROJECT_COLORS[color] }} />
      </span>
      <input
        autoFocus
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => !name.trim() && onDone()}
        onKeyDown={(e) => e.key === 'Escape' && onDone()}
        placeholder="Project name"
        aria-label="New project name"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
      />
    </form>
  );
}

export default function Sidebar({ onNewTask }) {
  const { user, logout } = useAuth();
  const { tasks, projects, tags } = useData();
  const [addingProject, setAddingProject] = useState(false);

  const today = localDay();
  const weekEnd = localDay(7);
  const open = tasks.filter((t) => !isDone(t));
  const viewCount = (id) => open.filter((t) => SMART_VIEWS[id].match(t, today, weekEnd)).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center px-5">
        <Logo />
      </div>

      <div className="px-3">
        <button type="button" onClick={onNewTask} className="btn btn-secondary w-full justify-start px-2.5">
          <Plus className="size-4 text-ink-3" />
          New task
          <kbd className="kbd ml-auto text-ink-3">N</kbd>
        </button>
      </div>

      <nav aria-label="Lists" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pt-5 pb-6">
        <Group>
          <NavItem to="/tasks" icon={ListTodo} label="All tasks" count={open.length} />
          <NavItem to="/today" icon={CalendarCheck} label="Today" count={viewCount('today')} />
          <NavItem to="/upcoming" icon={CalendarClock} label="Upcoming" count={viewCount('upcoming')} />
          <NavItem to="/overdue" icon={CircleAlert} label="Overdue" count={viewCount('overdue')} alert />
        </Group>

        <Group>
          <NavItem to="/calendar" icon={CalendarDays} label="Calendar" />
          <NavItem to="/insights" icon={ChartColumn} label="Insights" />
        </Group>

        <Group
          label="Projects"
          action={
            <button type="button" onClick={() => setAddingProject(true)} className="icon-btn size-7" aria-label="New project">
              <Plus className="size-4" />
            </button>
          }
        >
          {projects.map((p) => (
            <NavItem
              key={p._id}
              to={`/projects/${p._id}`}
              color={PROJECT_COLORS[p.color]}
              label={p.name}
              count={open.filter((t) => t.project === p._id).length}
            />
          ))}
          {addingProject && <NewProjectForm onDone={() => setAddingProject(false)} />}
          {!projects.length && !addingProject && (
            <button
              type="button"
              onClick={() => setAddingProject(true)}
              className="flex h-8 w-full cursor-pointer items-center rounded-lg px-2.5 text-left text-[13px] text-ink-3 hover:text-ink-2"
            >
              Group tasks into a project
            </button>
          )}
        </Group>

        {tags.length > 0 && (
          <Group label="Tags">
            {tags.slice(0, 8).map((t) => (
              <NavItem key={t.name} to={`/tags/${encodeURIComponent(t.name)}`} icon={Hash} label={t.name} count={t.open} />
            ))}
          </Group>
        )}
      </nav>

      <div className="flex shrink-0 items-center gap-1 border-t border-line p-3">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 transition-colors ${isActive ? 'bg-raised' : 'hover:bg-raised/60'}`
          }
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-raised text-[11px] font-medium text-ink-2" aria-hidden>
            {initials(user.name)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] text-ink">{user.name}</span>
            <span className="block text-xs text-ink-3">Settings</span>
          </span>
        </NavLink>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => {
            logout();
            toast.success('Signed out');
          }}
          className="icon-btn"
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}
