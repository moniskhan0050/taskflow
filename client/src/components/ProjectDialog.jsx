import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoaderCircle, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { PROJECT_COLORS } from '../lib/tasks';

// Rename, recolor or delete a project. Deleting keeps the tasks; they just leave the project.
export default function ProjectDialog({ project, onClose }) {
  const { updateProject, deleteProject } = useData();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const [name, setName] = useState(project.name);
  const [color, setColor] = useState(project.color);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const saved = await updateProject(project, { name: name.trim(), color });
    setSaving(false);
    if (saved) onClose();
  };

  const remove = () => {
    if (!confirming) return setConfirming(true);
    navigate('/tasks', { replace: true }); // leave first so the page never renders a missing project
    deleteProject(project);
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="project-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-surface p-0 text-ink shadow-[0_24px_64px_rgb(0_0_0/0.28)] backdrop:bg-black/50 motion-safe:open:animate-pop"
    >
      <form onSubmit={save}>
        <header className="flex items-center justify-between px-5 pt-5">
          <h2 id="project-dialog-title" className="text-[15px] font-medium">
            Edit project
          </h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
            <X className="size-4" />
          </button>
        </header>

        <div className="space-y-5 px-5 pt-4 pb-6">
          <div>
            <label htmlFor="project-name" className="label">
              Name
            </label>
            <input
              id="project-name"
              required
              autoFocus
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
            />
          </div>

          <fieldset>
            <legend className="label">Color</legend>
            <div className="flex gap-2">
              {Object.entries(PROJECT_COLORS).map(([id, hex]) => (
                <label
                  key={id}
                  title={id}
                  className="grid size-8 cursor-pointer place-items-center rounded-lg border border-line transition-colors hover:border-line-strong has-checked:border-ink-3 has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input type="radio" name="color" value={id} checked={color === id} onChange={() => setColor(id)} className="sr-only" />
                  <span className="size-3 rounded-full" style={{ background: hex }} />
                  <span className="sr-only">{id}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <footer className="flex items-center gap-2 border-t border-line px-5 py-4">
          <button type="button" onClick={remove} className="btn btn-ghost mr-auto px-2.5 text-negative hover:text-negative">
            {confirming ? 'Click again to delete' : 'Delete'}
          </button>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving || !name.trim()} className="btn btn-primary">
            {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            Save
          </button>
        </footer>
      </form>
    </dialog>
  );
}
