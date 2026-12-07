import { useState } from 'react';
import { ArrowLeft, ArrowRight, ListChecks } from 'lucide-react';
import { useData } from '../context/DataContext';
import { STATUSES, TASK_DRAG_TYPE, describeDue, isDone } from '../lib/tasks';
import { PriorityBars, ProjectTag, StatusBox } from './TaskCard';

function BoardCard({ task, project, column, dragging, onDragStart, onDragEnd }) {
  const { openEditor, setStatus } = useData();
  const due = describeDue(task);
  const stepsDone = task.subtasks.filter((s) => s.done).length;
  // Arrow buttons move a card without dragging: for keyboards and touch screens.
  const moves = [
    [STATUSES[column - 1], ArrowLeft],
    [STATUSES[column + 1], ArrowRight],
  ].filter(([target]) => target);

  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData(TASK_DRAG_TYPE, task._id);
        onDragStart(task._id);
      }}
      onDragEnd={onDragEnd}
      className={`group rounded-lg border border-line bg-surface p-3 transition-[opacity,border-color] hover:border-line-strong pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing ${
        dragging ? 'opacity-40' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => openEditor({ task })}
        className={`block w-full cursor-pointer text-left text-[13px] leading-5 wrap-break-word ${isDone(task) ? 'text-ink-3 line-through' : 'text-ink'}`}
      >
        {task.title}
      </button>

      <div className="mt-2 flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
        <span className="flex items-center" title={`${task.priority} priority`}>
          <PriorityBars priority={task.priority} />
          <span className="sr-only">{task.priority} priority</span>
        </span>
        {due && (
          <time dateTime={due.day} className={`tabular-nums ${due.tone}`}>
            {due.label}
          </time>
        )}
        {task.subtasks.length > 0 && (
          <span className="flex items-center gap-1 tabular-nums">
            <ListChecks className="size-3.5" aria-hidden />
            {stepsDone}/{task.subtasks.length}
          </span>
        )}
        {project && <ProjectTag project={project} />}
        <span className="ml-auto flex transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100">
          {moves.map(([target, Icon]) => (
            <button
              key={target.id}
              type="button"
              onClick={() => setStatus(task, target.id)}
              className="icon-btn size-7"
              aria-label={`Move "${task.title}" to ${target.label}`}
              title={`Move to ${target.label}`}
            >
              <Icon className="size-3.5" />
            </button>
          ))}
        </span>
      </div>

      {task.tags.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-ink-3">
          {task.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      )}
    </li>
  );
}

// Kanban view: one column per status. Drag a card to another column, or use its arrow buttons.
export default function TaskBoard({ tasks, projectFor }) {
  const { setStatus } = useData();
  const [dragId, setDragId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);
  const endDrag = () => {
    setDragId(null);
    setOverColumn(null);
  };

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
      {STATUSES.map((column, i) => {
        const items = tasks.filter((t) => t.status === column.id);
        return (
          <section
            key={column.id}
            aria-labelledby={`column-${column.id}`}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes(TASK_DRAG_TYPE)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setOverColumn(column.id);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOverColumn(null)}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData(TASK_DRAG_TYPE);
              const task = tasks.find((t) => t._id === id);
              if (task && task.status !== column.id) setStatus(task, column.id);
              endDrag();
            }}
            className={`card flex w-[82%] shrink-0 snap-start flex-col transition-colors sm:w-auto ${
              overColumn === column.id ? 'border-accent/60 bg-raised/50' : ''
            }`}
          >
            <header className="flex h-11 items-center gap-2.5 border-b border-line px-3.5">
              <StatusBox status={column.id} />
              <h2 id={`column-${column.id}`} className="text-[13px] font-medium text-ink">
                {column.label}
              </h2>
              <span className="font-mono text-xs text-ink-3 tabular-nums">{items.length}</span>
            </header>
            <ul className="flex min-h-40 flex-1 flex-col gap-2 p-2">
              {items.map((task) => (
                <BoardCard
                  key={task._id}
                  task={task}
                  project={projectFor(task)}
                  column={i}
                  dragging={dragId === task._id}
                  onDragStart={setDragId}
                  onDragEnd={endDrag}
                />
              ))}
              {!items.length && (
                <li className="grid flex-1 place-items-center rounded-lg border border-dashed border-line px-4 py-8 text-xs text-ink-3">
                  {dragId ? 'Drop here' : 'Nothing here'}
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
