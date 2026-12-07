import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../services/api';
import { isDone } from '../lib/tasks';
import TaskModal from '../components/TaskModal';

const DataContext = createContext(null);
const UNDO_MS = 5000;
const byNewest = (a, b) => b.createdAt.localeCompare(a.createdAt);

// Runs a request; on failure shows the server's message and resolves to null instead of throwing.
const attempt = (request) =>
  request().catch((err) => {
    toast.error(getErrorMessage(err));
    return null;
  });

// The signed-in user's tasks and projects, shared by every page. Mounted inside the signed-in shell only,
// so logging out unmounts it and the data goes with it.
export function DataProvider({ children }) {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null); // TaskModal props ({ task } or { defaults }) while it is open
  const pendingDeletes = useRef(new Set());

  useEffect(() => {
    Promise.all([api.get('/tasks'), api.get('/projects')])
      .then(([taskRes, projectRes]) => {
        setTasks(taskRes.data);
        setProjects(projectRes.data);
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));

    const timers = pendingDeletes.current;
    return () => timers.forEach(clearTimeout); // logging out inside the undo window keeps the task
  }, []);

  const mergeTask = (id, changes) => setTasks((ts) => ts.map((t) => (t._id === id ? { ...t, ...changes } : t)));

  const createTask = (data) =>
    attempt(async () => {
      const { data: task } = await api.post('/tasks', data);
      setTasks((ts) => [task, ...ts]);
      toast.success('Task added', { id: 'task' });
      return task;
    });

  // Optimistic: the UI changes at once and rolls back if the server refuses.
  const updateTask = (task, changes, message) => {
    mergeTask(task._id, changes);
    return attempt(async () => {
      try {
        const { data } = await api.patch(`/tasks/${task._id}`, changes);
        mergeTask(data._id, data);
        if (message) toast.success(message, { id: 'task' });
        return data;
      } catch (err) {
        mergeTask(task._id, task);
        throw err;
      }
    });
  };

  const setStatus = (task, status) =>
    updateTask(task, { status }, { todo: 'Moved to To do', doing: 'Moved to Doing', done: 'Marked as done' }[status]);
  const toggleDone = (task) => setStatus(task, isDone(task) ? 'todo' : 'done');

  // shortcut: the DELETE is sent when the undo window ends, so closing the tab within 5s keeps the task.
  const deleteTask = (task) => {
    setTasks((ts) => ts.filter((t) => t._id !== task._id));
    const restore = () => setTasks((ts) => [...ts, task].sort(byNewest));

    const timer = setTimeout(() => {
      pendingDeletes.current.delete(timer);
      api.delete(`/tasks/${task._id}`).catch((err) => {
        restore();
        toast.error(getErrorMessage(err));
      });
    }, UNDO_MS);
    pendingDeletes.current.add(timer);

    toast(
      (t) => (
        <span className="flex items-center gap-4">
          Task deleted
          <button
            type="button"
            className="cursor-pointer font-medium text-accent underline-offset-4 hover:underline"
            onClick={() => {
              clearTimeout(timer);
              pendingDeletes.current.delete(timer);
              restore();
              toast.dismiss(t.id);
            }}
          >
            Undo
          </button>
        </span>
      ),
      { duration: UNDO_MS },
    );
  };

  const createProject = (data) =>
    attempt(async () => {
      const { data: project } = await api.post('/projects', data);
      setProjects((ps) => [...ps, project]);
      return project;
    });

  const updateProject = (project, changes) =>
    attempt(async () => {
      const { data } = await api.patch(`/projects/${project._id}`, changes);
      setProjects((ps) => ps.map((p) => (p._id === data._id ? data : p)));
      return data;
    });

  // The server keeps the project's tasks and clears their project; mirror that locally.
  const deleteProject = (project) =>
    attempt(async () => {
      await api.delete(`/projects/${project._id}`);
      setProjects((ps) => ps.filter((p) => p._id !== project._id));
      setTasks((ts) => ts.map((t) => (t.project === project._id ? { ...t, project: null } : t)));
      toast.success(`Deleted “${project.name}”, its tasks were kept`);
      return true;
    });

  // Every tag in use with its number of open tasks, busiest first.
  const tags = useMemo(() => {
    const open = new Map();
    for (const t of tasks) for (const tag of t.tags) open.set(tag, (open.get(tag) ?? 0) + (isDone(t) ? 0 : 1));
    return [...open]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, open: count }));
  }, [tasks]);

  const saveEditor = async (data) => {
    const saved = editor.task ? await updateTask(editor.task, data, 'Task updated') : await createTask(data);
    if (saved) setEditor(null);
  };

  const value = {
    tasks,
    projects,
    tags,
    loading,
    createTask,
    updateTask,
    setStatus,
    toggleDone,
    deleteTask,
    createProject,
    updateProject,
    deleteProject,
    openEditor: setEditor,
  };

  return (
    <DataContext.Provider value={value}>
      {children}
      {editor && <TaskModal {...editor} onClose={() => setEditor(null)} onSubmit={saveEditor} />}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);
