import { useCallback, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, Plus } from 'lucide-react';
import { DataProvider, useData } from '../context/DataContext';
import { defaultsForPath } from '../lib/tasks';
import Sidebar from './Sidebar';
import Logo from './Logo';

// N opens a new task, / jumps to the page's search. Ignored while typing or while a dialog is open.
function useShortcuts(openNew) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNew();
      } else if (e.key === '/') {
        const search = document.getElementById('task-search');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openNew]);
}

function Shell() {
  const { pathname } = useLocation();
  const { openEditor } = useData();
  const drawerRef = useRef(null);
  const openNew = useCallback(() => openEditor({ defaults: defaultsForPath(pathname) }), [openEditor, pathname]);

  useShortcuts(openNew);
  useEffect(() => drawerRef.current?.close(), [pathname]); // following a link closes the mobile menu

  return (
    <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-deep lg:block">
        <Sidebar onNewTask={openNew} />
      </aside>

      <dialog
        ref={drawerRef}
        aria-label="Menu"
        onMouseDown={(e) => e.target === e.currentTarget && drawerRef.current.close()}
        className="m-0 h-dvh max-h-none w-68 max-w-[85vw] border-r border-line bg-deep p-0 text-ink backdrop:bg-black/50 motion-safe:open:animate-drawer lg:hidden"
      >
        <Sidebar
          onNewTask={() => {
            drawerRef.current.close();
            openNew();
          }}
        />
      </dialog>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-canvas px-2 sm:px-4 lg:hidden">
          <button type="button" className="icon-btn" aria-label="Open menu" onClick={() => drawerRef.current.showModal()}>
            <Menu className="size-4" />
          </button>
          <Logo />
          <button type="button" onClick={openNew} className="btn btn-primary ml-auto h-8 px-3" aria-label="New task">
            <Plus className="size-4" />
            <span className="hidden sm:inline">New task</span>
          </button>
        </header>

        <main className="px-4 pt-6 pb-16 sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

// Layout for every signed-in page: sidebar on wide screens, a drawer behind the menu button on small ones.
export default function AppShell() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}
