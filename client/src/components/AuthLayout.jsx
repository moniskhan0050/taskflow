import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import StatsCards from './StatsCards';
import TaskCard from './TaskCard';
import { localDay } from '../lib/tasks';

const due = (offset) => `${localDay(offset)}T00:00:00.000Z`;
const SAMPLE_TASKS = [
  { _id: '1', title: 'Send invoice to Mehta & Co.', description: 'October retainer, net 15', priority: 'High', dueDate: due(0), status: 'todo', tags: [], subtasks: [] },
  { _id: '2', title: 'Book train tickets to Pune', description: '', priority: 'Medium', dueDate: null, status: 'done', tags: [], subtasks: [] },
  { _id: '3', title: 'Review pull request #42', description: 'Auth middleware and token expiry', priority: 'Medium', dueDate: due(2), status: 'doing', tags: ['work'], subtasks: [{ _id: 's1', title: 'Read diff', done: true }, { _id: 's2', title: 'Run tests', done: true }, { _id: 's3', title: 'Leave review', done: false }] },
  { _id: '4', title: 'Renew gym membership', description: '', priority: 'Low', dueDate: due(-1), status: 'done', tags: [], subtasks: [] },
  { _id: '5', title: 'Draft slides for the Friday demo', description: 'Five slides and one live walkthrough', priority: 'High', dueDate: due(4), status: 'todo', tags: [], subtasks: [] },
];
const noop = () => {};

// The real dashboard components with sample data, so the preview is the product itself.
function ProductPreview() {
  return (
    <div
      inert
      aria-hidden="true"
      className="w-full max-w-xl space-y-4 select-none [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
    >
      <StatsCards stats={{ total: 5, pending: 3, completed: 2, rate: 40 }} />
      <ul className="card divide-y divide-line overflow-hidden @container">
        {SAMPLE_TASKS.map((task) => (
          <TaskCard key={task._id} task={task} onToggle={noop} onEdit={noop} onDelete={noop} />
        ))}
      </ul>
    </div>
  );
}

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-4 sm:px-8">
        <header className="flex h-10 items-center justify-between">
          <Logo />
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[360px] motion-safe:animate-enter">
            <h1 className="text-2xl font-medium text-ink">{title}</h1>
            <p className="mt-2 text-sm text-ink-2">{subtitle}</p>
            <div className="mt-8">{children}</div>
            <p className="mt-8 text-[13px] text-ink-2">{footer}</p>
          </div>
        </main>
      </div>

      <aside className="hidden items-center justify-center overflow-hidden border-l border-line bg-deep px-12 lg:flex">
        <ProductPreview />
      </aside>
    </div>
  );
}

export function Field({ label, type = 'text', hint, ...inputProps }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? 'text' : type}
          className={`input h-10 ${isPassword ? 'pr-11' : ''}`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="icon-btn absolute top-1 right-1"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-xs text-ink-3">
          {hint}
        </p>
      )}
    </div>
  );
}
