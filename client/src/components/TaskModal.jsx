import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LoaderCircle, Plus, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { PRIORITIES, STATUSES } from '../lib/tasks';
import { PriorityBars, StatusBox } from './TaskCard';

const MAX_TAGS = 10;
const MAX_SUBTASKS = 30;
const normalizeTag = (text) => text.trim().replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase().slice(0, 24);

// Segmented radio group shared by Status and Priority.
function Segmented({ legend, name, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid h-9 grid-cols-3 gap-1 rounded-lg border border-line bg-raised p-[3px]">
        {options.map(({ id, label, glyph }) => (
          <label
            key={id}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[5px] text-[13px] text-ink-2 transition-colors hover:text-ink has-checked:bg-surface has-checked:text-ink has-checked:shadow-[0_0_0_1px_var(--color-line)] has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            {glyph}
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Mounted only while open. Native <dialog> gives focus trapping, Esc-to-close and a backdrop for free.
export default function TaskModal({ task, defaults = {}, onClose, onSubmit }) {
  const { projects, tags: knownTags } = useData();
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [stepDraft, setStepDraft] = useState('');
  const [form, setForm] = useState(() => ({
    title: task?.title ?? defaults.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'Medium',
    status: task?.status ?? 'todo',
    dueDate: task?.dueDate?.slice(0, 10) ?? defaults.dueDate ?? '',
    project: task?.project ?? defaults.project ?? '',
    tags: task?.tags ?? defaults.tags ?? [],
    // New steps get a temporary key for React; saved ones keep their server _id.
    subtasks: (task?.subtasks ?? []).map((s) => ({ ...s, key: s._id })),
  }));

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
    titleRef.current.focus();
  }, []);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setSubtasks = (fn) => setForm((f) => ({ ...f, subtasks: fn(f.subtasks) }));

  const withDraftTag = (tags) => {
    const tag = normalizeTag(tagDraft);
    return tag && !tags.includes(tag) && tags.length < MAX_TAGS ? [...tags, tag] : tags;
  };
  const commitTag = () => {
    set('tags', withDraftTag(form.tags));
    setTagDraft('');
  };

  const withDraftStep = (subtasks) =>
    stepDraft.trim() && subtasks.length < MAX_SUBTASKS
      ? [...subtasks, { key: crypto.randomUUID(), title: stepDraft.trim(), done: false }]
      : subtasks;
  const commitStep = () => {
    setSubtasks(withDraftStep);
    setStepDraft('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    // Text still sitting in the tag or step field counts, so nothing typed is lost on Save.
    await onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      status: form.status,
      dueDate: form.dueDate || null,
      project: form.project || null,
      tags: withDraftTag(form.tags),
      subtasks: withDraftStep(form.subtasks)
        .filter((s) => s.title.trim())
        .map(({ _id, title, done }) => ({ ...(_id && { _id }), title: title.trim(), done })),
    });
    setSaving(false); // the provider closes the modal on success and shows a toast on failure
  };

  const stepsDone = form.subtasks.filter((s) => s.done).length;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="task-modal-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-[0_24px_64px_rgb(0_0_0/0.28)] backdrop:bg-black/50 motion-safe:open:animate-pop"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-center justify-between px-5 pt-5">
          <h2 id="task-modal-title" className="text-[15px] font-medium">
            {task ? 'Edit task' : 'New task'}
          </h2>
          <div className="-mr-2 flex items-center gap-1 text-ink-3">
            <kbd className="kbd">Esc</kbd>
            <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 space-y-5 overflow-y-auto px-5 pt-4 pb-6">
          <div>
            <label htmlFor="task-title" className="label">
              Title
            </label>
            <input
              id="task-title"
              ref={titleRef}
              required
              maxLength={120}
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="What needs doing"
              className="input"
            />
          </div>

          <div>
            <label htmlFor="task-description" className="label">
              Notes
            </label>
            <textarea
              id="task-description"
              rows={2}
              maxLength={1000}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Optional"
              className="input resize-none"
            />
          </div>

          <fieldset>
            <legend className="label flex w-full items-center justify-between">
              Subtasks
              {form.subtasks.length > 0 && (
                <span className="font-mono text-xs font-normal text-ink-3 tabular-nums">
                  {stepsDone}/{form.subtasks.length}
                </span>
              )}
            </legend>
            <ul className="rounded-lg border border-line">
              {form.subtasks.map((step, i) => (
                <li key={step.key} className="group flex h-9 items-center gap-2 border-b border-line pr-1 pl-1.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={step.done}
                    aria-label={step.title || 'Subtask'}
                    onClick={() => setSubtasks((ss) => ss.map((s, j) => (j === i ? { ...s, done: !s.done } : s)))}
                    className="group/check grid size-6 cursor-pointer place-items-center rounded-md"
                  >
                    <StatusBox status={step.done ? 'done' : 'todo'} />
                  </button>
                  <input
                    value={step.title}
                    maxLength={120}
                    aria-label="Subtask"
                    onChange={(e) => setSubtasks((ss) => ss.map((s, j) => (j === i ? { ...s, title: e.target.value } : s)))}
                    className={`h-full min-w-0 flex-1 bg-transparent text-sm outline-none ${step.done ? 'text-ink-3 line-through' : 'text-ink'}`}
                  />
                  <button
                    type="button"
                    onClick={() => setSubtasks((ss) => ss.filter((_, j) => j !== i))}
                    className="icon-btn size-7 pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
                    aria-label={`Remove "${step.title}"`}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
              <li className="flex h-9 items-center gap-2 pr-2 pl-2.5">
                <Plus className="size-4 shrink-0 text-ink-3" aria-hidden />
                <input
                  value={stepDraft}
                  maxLength={120}
                  disabled={form.subtasks.length >= MAX_SUBTASKS}
                  onChange={(e) => setStepDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitStep();
                    }
                  }}
                  placeholder="Add a step"
                  aria-label="Add a subtask"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
                />
                {stepDraft.trim() && <kbd className="kbd text-ink-3">↵</kbd>}
              </li>
            </ul>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <Segmented
              legend="Status"
              name="status"
              value={form.status}
              onChange={(v) => set('status', v)}
              options={STATUSES.map((s) => ({ ...s, glyph: <StatusBox status={s.id} /> }))}
            />
            <Segmented
              legend="Priority"
              name="priority"
              value={form.priority}
              onChange={(v) => set('priority', v)}
              options={PRIORITIES.map((p) => ({ id: p, label: p, glyph: <PriorityBars priority={p} /> }))}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="task-due" className="label">
                Due date
              </label>
              <input
                id="task-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
                className="input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="task-project" className="label">
                Project
              </label>
              <div className="relative">
                <select
                  id="task-project"
                  value={form.project}
                  onChange={(e) => set('project', e.target.value)}
                  className="input cursor-pointer appearance-none pr-8"
                >
                  <option value="">No project</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="task-tags" className="label">
              Tags
            </label>
            <div className="input flex h-auto min-h-9 flex-wrap items-center gap-1.5 py-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20">
              {form.tags.map((tag) => (
                <span key={tag} className="flex h-6 items-center gap-0.5 rounded-md border border-line bg-surface pr-0.5 pl-2 text-xs text-ink-2">
                  #{tag}
                  <button
                    type="button"
                    onClick={() => set('tags', form.tags.filter((t) => t !== tag))}
                    className="grid size-5 cursor-pointer place-items-center rounded text-ink-3 hover:text-ink"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <input
                id="task-tags"
                list="known-tags"
                value={tagDraft}
                maxLength={25}
                disabled={form.tags.length >= MAX_TAGS}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    commitTag();
                  } else if (e.key === 'Backspace' && !tagDraft && form.tags.length) {
                    set('tags', form.tags.slice(0, -1));
                  }
                }}
                onBlur={commitTag}
                placeholder={form.tags.length ? '' : 'Type a tag and press Enter'}
                className="h-6 min-w-24 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
              />
              <datalist id="known-tags">
                {knownTags.map((t) => (
                  <option key={t.name} value={t.name} />
                ))}
              </datalist>
            </div>
          </div>
        </div>

        <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving || !form.title.trim()} className="btn btn-primary">
            {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {task ? 'Save changes' : 'Create task'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
