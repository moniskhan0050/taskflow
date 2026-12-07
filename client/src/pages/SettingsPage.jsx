import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, LoaderCircle, Moon, Sun } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { STATUS_LABEL, dueDay, localDay } from '../lib/tasks';

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-b border-line py-8 first:pt-0 last:border-b-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10">
      <div>
        <h2 className="text-sm font-medium text-ink">{title}</h2>
        <p className="mt-1 text-[13px] text-ink-3">{description}</p>
      </div>
      <div className="card p-5">{children}</div>
    </section>
  );
}

// Wraps a form action: blocks double submits and turns failures into a toast.
function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return [busy, submit];
}

function SaveButton({ busy, disabled, children }) {
  return (
    <div className="flex justify-end">
      <button type="submit" disabled={busy || disabled} className="btn btn-primary">
        {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
    </div>
  );
}

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [busy, submit] = useSubmit(async () => {
    const { data } = await api.patch('/auth/me', { name: name.trim() });
    updateUser(data.user);
    toast.success('Name updated');
  });

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="profile-name" className="label">
          Name
        </label>
        <input
          id="profile-name"
          required
          maxLength={50}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input"
        />
      </div>
      <div>
        <p className="label">Email</p>
        <p className="text-sm text-ink-2">{user.email}</p>
      </div>
      <SaveButton busy={busy} disabled={!name.trim() || name.trim() === user.name}>
        Save
      </SaveButton>
    </form>
  );
}

function PasswordForm() {
  const { replaceToken } = useAuth();
  const blank = { current: '', next: '', confirm: '' };
  const [form, setForm] = useState(blank);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const mismatch = form.confirm && form.next !== form.confirm;
  const [busy, submit] = useSubmit(async () => {
    const { data } = await api.patch('/auth/password', { currentPassword: form.current, newPassword: form.next });
    replaceToken(data.token);
    setForm(blank);
    toast.success('Password changed, other devices are signed out');
  });

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="password-current" className="label">
          Current password
        </label>
        <input id="password-current" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} className="input" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="password-new" className="label">
            New password
          </label>
          <input
            id="password-new"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            value={form.next}
            onChange={set('next')}
            aria-describedby="password-hint"
            className="input"
          />
          <p id="password-hint" className="mt-1.5 text-xs text-ink-3">
            At least 8 characters
          </p>
        </div>
        <div>
          <label htmlFor="password-confirm" className="label">
            Repeat new password
          </label>
          <input
            id="password-confirm"
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={set('confirm')}
            aria-invalid={Boolean(mismatch)}
            aria-describedby="password-match"
            className="input"
          />
          <p id="password-match" className={`mt-1.5 text-xs ${mismatch ? 'text-negative' : 'text-ink-3'}`}>
            {mismatch ? 'Passwords don’t match' : 'Type it again'}
          </p>
        </div>
      </div>
      <SaveButton busy={busy} disabled={!form.current || form.next.length < 8 || form.next !== form.confirm}>
        Change password
      </SaveButton>
    </form>
  );
}

function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <fieldset>
      <legend className="label">Theme</legend>
      <div className="grid h-9 max-w-xs grid-cols-2 gap-1 rounded-lg border border-line bg-raised p-[3px]">
        {[
          ['light', Sun, 'Light'],
          ['dark', Moon, 'Dark'],
        ].map(([id, Icon, label]) => (
          <label
            key={id}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[5px] text-[13px] text-ink-2 transition-colors hover:text-ink has-checked:bg-surface has-checked:text-ink has-checked:shadow-[0_0_0_1px_var(--color-line)] has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => setTheme(id)} className="sr-only" />
            <Icon className="size-4" aria-hidden />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const csvCell = (value) => {
  const text = String(value);
  // Spreadsheets run cells starting with = + - @ as formulas; a leading ' keeps them plain text.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function ExportData() {
  const { user } = useAuth();
  const { tasks, projects } = useData();
  const projectName = (id) => projects.find((p) => p._id === id)?.name ?? '';
  const stamp = localDay();

  const exportJson = () =>
    download(
      `taskflow-${stamp}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), user: { name: user.name, email: user.email }, projects, tasks }, null, 2),
      'application/json',
    );

  const exportCsv = () => {
    const header = ['Title', 'Status', 'Priority', 'Due date', 'Project', 'Tags', 'Subtasks done', 'Subtasks', 'Notes', 'Created', 'Completed'];
    const rows = tasks.map((t) => [
      t.title,
      STATUS_LABEL[t.status],
      t.priority,
      dueDay(t) ?? '',
      projectName(t.project),
      t.tags.join(' '),
      t.subtasks.filter((s) => s.done).length,
      t.subtasks.length,
      t.description,
      t.createdAt.slice(0, 10),
      t.completedAt?.slice(0, 10) ?? '',
    ]);
    // The BOM tells Excel the file is UTF-8, so non-English titles survive.
    download(`taskflow-${stamp}.csv`, `﻿${[header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}`, 'text/csv');
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="text-[13px] text-ink-2 tabular-nums">
        {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} and {projects.length} {projects.length === 1 ? 'project' : 'projects'}
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={exportCsv} className="btn btn-secondary">
          <Download className="size-4" aria-hidden />
          CSV
        </button>
        <button type="button" onClick={exportJson} className="btn btn-secondary">
          <Download className="size-4" aria-hidden />
          JSON
        </button>
      </div>
    </div>
  );
}

function DeleteAccount() {
  const { logout } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, submit] = useSubmit(async () => {
    await api.delete('/auth/me', { data: { password } });
    logout();
    toast.success('Your account and all its data were deleted');
  });

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-[13px] text-ink-2">This removes your account, every task and every project. It can’t be undone.</p>
      <div>
        <label htmlFor="delete-password" className="label">
          Your password, to confirm
        </label>
        <input
          id="delete-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input"
        />
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={busy || !password} className="btn border border-negative/40 text-negative hover:bg-negative/10">
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
          Delete account
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-8">
        <h1 className="text-2xl font-medium text-ink">Settings</h1>
      </header>
      <Section title="Profile" description="The name shown in the sidebar">
        <ProfileForm />
      </Section>
      <Section title="Password" description="Changing it signs you out on every other device">
        <PasswordForm />
      </Section>
      <Section title="Appearance" description="Saved on this device">
        <ThemePicker />
      </Section>
      <Section title="Export" description="Download everything as a spreadsheet or as JSON">
        <ExportData />
      </Section>
      <Section title="Delete account" description="Permanently remove your account and data">
        <DeleteAccount />
      </Section>
    </div>
  );
}
