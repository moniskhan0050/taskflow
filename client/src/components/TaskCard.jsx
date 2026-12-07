import { ListChecks, Pencil, Trash2 } from 'lucide-react';
import { PRIORITY_LEVEL, PROJECT_COLORS, describeDue, isDone } from '../lib/tasks';

// Signal-strength bars: priority reads from shape, colour only marks High.
export function PriorityBars({ priority }) {
  const level = PRIORITY_LEVEL[priority] ?? 2;
  return (
    <svg viewBox="0 0 12 12" className={`size-3 shrink-0 ${priority === 'High' ? 'text-negative' : 'text-ink-2'}`} aria-hidden>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1 + i * 4}
          y={8 - i * 3}
          width="2.5"
          height={3 + i * 3}
          rx="0.75"
          className={i < level ? 'fill-current' : 'fill-line-strong'}
        />
      ))}
    </svg>
  );
}

// The app's checkbox: empty for To do, half-lit for Doing, filled with a check for Done.
export function StatusBox({ status }) {
  const done = status === 'done';
  return (
    <span
      className={`relative grid size-4 shrink-0 place-items-center overflow-hidden rounded-[4px] border-[1.5px] transition-colors ${
        done
          ? 'border-accent bg-accent text-on-accent'
          : status === 'doing'
            ? 'border-accent text-transparent'
            : 'border-ink-3/60 text-transparent group-hover/check:border-ink-2'
      }`}
      aria-hidden
    >
      {status === 'doing' && <span className="absolute inset-x-0 bottom-0 h-1/2 bg-accent/80" />}
      <svg viewBox="0 0 12 12" fill="none" className="relative size-3">
        <path
          d="M2.5 6.2 5 8.5l4.5-5"
          pathLength="1"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`[stroke-dasharray:1] transition-[stroke-dashoffset] duration-300 ease-out ${
            done ? '[stroke-dashoffset:0]' : '[stroke-dashoffset:1]'
          }`}
        />
      </svg>
    </span>
  );
}

export function ProjectTag({ project }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: PROJECT_COLORS[project.color] }} aria-hidden />
      <span className="truncate">{project.name}</span>
    </span>
  );
}

// `project` is the task's project object (or null when it has none or the list already shows one project).
export default function TaskCard({ task, project, onToggle, onEdit, onDelete }) {
  const { title, description, priority, status, tags = [], subtasks = [] } = task;
  const done = isDone(task);
  const due = describeDue(task);
  const subtasksDone = subtasks.filter((s) => s.done).length;
  const hasMeta = project || status === 'doing' || subtasks.length > 0 || tags.length > 0;

  return (
    <li className="group grid grid-cols-[auto_1fr_auto] items-start gap-x-3 gap-y-2 px-4 py-3 transition-colors [grid-template-areas:'check_title_actions'_'._meta_meta'] hover:bg-raised/40 @xl:grid-cols-[auto_1fr_5rem_7rem_auto] @xl:px-5 @xl:[grid-template-areas:'check_title_prio_due_actions']">
      <button
        type="button"
        role="checkbox"
        aria-checked={done ? true : status === 'doing' ? 'mixed' : false}
        aria-label={title}
        onClick={() => onToggle(task)}
        className="group/check -m-1 mt-px grid size-6 cursor-pointer place-items-center rounded-md [grid-area:check]"
      >
        <StatusBox status={status} />
      </button>

      <button type="button" onClick={() => onEdit(task)} className="min-w-0 cursor-pointer text-left [grid-area:title]">
        {/* Background-drawn line so the strikethrough can animate in */}
        <span
          className={`box-decoration-clone bg-[linear-gradient(currentColor,currentColor)] bg-position-[0_55%] bg-no-repeat leading-5 wrap-break-word transition-[background-size,color] duration-300 ease-out ${
            done ? 'bg-size-[100%_1px] text-ink-3' : 'bg-size-[0%_1px] text-ink'
          }`}
        >
          {title}
        </span>
        {description && <span className="mt-0.5 block truncate text-[13px] text-ink-3">{description}</span>}
        {hasMeta && (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
            {status === 'doing' && <span className="text-ink-2">In progress</span>}
            {project && <ProjectTag project={project} />}
            {subtasks.length > 0 && (
              <span className={`flex items-center gap-1 tabular-nums ${subtasksDone === subtasks.length ? 'text-ink-2' : ''}`}>
                <ListChecks className="size-3.5" aria-hidden />
                {subtasksDone}/{subtasks.length}
                <span className="sr-only">subtasks done</span>
              </span>
            )}
            {tags.map((tag) => (
              <span key={tag}>#{tag}</span>
            ))}
          </span>
        )}
      </button>

      <div className="flex items-center gap-4 [grid-area:meta] @xl:contents">
        <span className="flex items-center gap-1.5 text-xs text-ink-2 @xl:mt-0.5 @xl:[grid-area:prio]">
          <PriorityBars priority={priority} />
          {priority}
        </span>
        {due && (
          <time dateTime={due.day} className={`text-xs tabular-nums @xl:mt-0.5 @xl:text-right @xl:[grid-area:due] ${due.tone}`}>
            {due.label}
          </time>
        )}
      </div>

      <div className="-my-1.5 flex items-center transition-opacity [grid-area:actions] pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
        <button type="button" onClick={() => onEdit(task)} className="icon-btn" aria-label={`Edit "${title}"`}>
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          className="icon-btn hover:text-negative"
          aria-label={`Delete "${title}"`}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}
