import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useWorkspace } from './hooks/useWorkspace';
import { getErrorMessage } from './lib/api';
import { DEFAULT_FILTERS, VIEW_META } from './lib/constants';
import type {
  BoardFilters,
  ConfirmOptions,
  Project,
  ProjectInput,
  ProjectPatch,
  Task,
  TaskComment,
  TaskInput,
  TaskModalState,
  TaskPatch,
  TaskStatus,
  ToastMessage,
  View,
  ProjectModalState,
} from './types';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { OverviewView } from './components/OverviewView';
import { BoardView } from './components/BoardView';
import { ProjectsView } from './components/ProjectsView';
import { InsightsView } from './components/InsightsView';
import { ActivityView } from './components/ActivityView';
import { TaskModal } from './components/TaskModal';
import { ProjectModal } from './components/ProjectModal';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toasts } from './components/Toasts';

interface PendingConfirm {
  options: ConfirmOptions;
  action: () => Promise<void>;
}

const VALID_VIEWS: View[] = ['overview', 'board', 'projects', 'insights', 'activity'];

function viewFromHash(): View {
  const hash = window.location.hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  return (VALID_VIEWS as string[]).includes(hash) ? (hash as View) : 'overview';
}

export default function App() {
  const {
    data,
    loading,
    refreshing,
    error,
    refresh,
    createTask,
    updateTask,
    deleteTask,
    moveTask,
    addComment,
    createProject,
    updateProject,
    deleteProject,
  } = useWorkspace();

  const [view, setView] = useState<View>(() => viewFromHash());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filters, setFilters] = useState<BoardFilters>({ ...DEFAULT_FILTERS });
  const [taskModal, setTaskModal] = useState<TaskModalState | null>(null);
  const [projectModal, setProjectModal] = useState<ProjectModalState | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [retrying, setRetrying] = useState(false);

  const confirmResolverRef = useRef<((confirmed: boolean) => void) | null>(null);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<number[]>([]);

  // ---------------------------------------------------------------- toasts
  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      toastIdRef.current += 1;
      const id = toastIdRef.current;
      setToasts((previous) => [...previous.slice(-2), { ...toast, id }]);
      const timer = window.setTimeout(() => dismissToast(id), toast.tone === 'error' ? 6500 : 4200);
      toastTimersRef.current.push(timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  // ------------------------------------------------------------- navigation
  useEffect(() => {
    const syncView = () => setView(viewFromHash());
    window.addEventListener('hashchange', syncView);
    window.addEventListener('popstate', syncView);
    return () => {
      window.removeEventListener('hashchange', syncView);
      window.removeEventListener('popstate', syncView);
    };
  }, []);

  useEffect(() => {
    document.title = `${VIEW_META[view].title} · OpsBoard`;
    setSidebarOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [view]);

  const navigate = useCallback((next: View) => {
    setView(next);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, '', `#${next}`);
    }
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // --------------------------------------------------------------- derived
  const openTasks = useMemo(
    () => (data ? data.tasks.filter((task) => task.status !== 'done').length : 0),
    [data],
  );
  const activeProjects = useMemo(
    () => (data ? data.projects.filter((project) => project.status === 'active').length : 0),
    [data],
  );
  const taskIds = useMemo(() => new Set((data?.tasks ?? []).map((task) => task.id)), [data]);

  const editingTask =
    taskModal?.mode === 'edit' && taskModal.taskId
      ? (data?.tasks.find((task) => task.id === taskModal.taskId) ?? null)
      : null;
  const editingProject =
    projectModal?.mode === 'edit' && projectModal.projectId
      ? (data?.projects.find((project) => project.id === projectModal.projectId) ?? null)
      : null;

  // --------------------------------------------------------------- confirm
  const settleConfirm = useCallback((confirmed: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    setConfirmBusy(false);
    resolver?.(confirmed);
  }, []);

  const askConfirm = useCallback((options: ConfirmOptions, action: () => Promise<void>) => {
    confirmResolverRef.current?.(false);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState({ options, action });
    });
  }, []);

  const cancelConfirm = useCallback(() => {
    if (confirmBusy) return;
    settleConfirm(false);
  }, [confirmBusy, settleConfirm]);

  const handleConfirm = useCallback(async () => {
    if (!confirmState || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      settleConfirm(true);
    } catch (confirmError) {
      pushToast({
        tone: 'error',
        title: 'Action failed',
        message: getErrorMessage(confirmError),
      });
      settleConfirm(false);
    }
  }, [confirmBusy, confirmState, pushToast, settleConfirm]);

  // -------------------------------------------------------------- openers
  const openNewProject = useCallback(() => {
    setProjectModal({ mode: 'create' });
  }, []);

  const openNewTask = useCallback(
    (status?: TaskStatus) => {
      if (!data) return;
      if (data.projects.length === 0) {
        pushToast({
          tone: 'info',
          title: 'Create a project first',
          message: 'Tasks need a project workspace to live in.',
        });
        setProjectModal({ mode: 'create' });
        return;
      }
      setTaskModal(status ? { mode: 'create', initialStatus: status } : { mode: 'create' });
    },
    [data, pushToast],
  );

  const openTask = useCallback((taskId: string) => {
    setPaletteOpen(false);
    setTaskModal({ mode: 'edit', taskId });
  }, []);

  const openProjectTasks = useCallback(
    (projectId: string) => {
      setFilters({ ...DEFAULT_FILTERS, projectId });
      navigate('board');
    },
    [navigate],
  );

  const filterByMember = useCallback(
    (memberId: string) => {
      setFilters({ ...DEFAULT_FILTERS, assigneeId: memberId });
      navigate('board');
    },
    [navigate],
  );

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  // ------------------------------------------------------------ mutations
  const handleRefresh = useCallback(() => {
    void refresh({ silent: true }).then(
      () =>
        pushToast({
          tone: 'info',
          title: 'Workspace refreshed',
          message: 'Latest tasks, insights and cluster telemetry loaded.',
        }),
      (refreshError: unknown) =>
        pushToast({
          tone: 'error',
          title: 'Refresh failed',
          message: getErrorMessage(refreshError),
        }),
    );
  }, [pushToast, refresh]);

  const handleCreateTask = useCallback(
    async (input: TaskInput) => {
      const task = await createTask(input);
      pushToast({
        tone: 'success',
        title: 'Task created',
        message: `${task.projectKey} · ${task.title}`,
      });
    },
    [createTask, pushToast],
  );

  const handleUpdateTask = useCallback(
    async (id: string, patch: TaskPatch) => {
      const task = await updateTask(id, patch);
      pushToast({ tone: 'success', title: 'Task updated', message: task.title });
    },
    [pushToast, updateTask],
  );

  const handleDeleteTask = useCallback(
    (task: Task) =>
      askConfirm(
        {
          title: 'Delete this task?',
          message: `“${task.title}” will be permanently removed along with its comments. This can’t be undone.`,
          confirmLabel: 'Delete task',
          tone: 'danger',
        },
        async () => {
          await deleteTask(task.id);
          pushToast({ tone: 'success', title: 'Task deleted', message: task.title });
        },
      ),
    [askConfirm, deleteTask, pushToast],
  );

  const handleMoveTask = useCallback(
    (taskId: string, status: TaskStatus) => {
      const task = data?.tasks.find((candidate) => candidate.id === taskId);
      void moveTask(taskId, status).then(
        () => {
          if (status === 'done' && task) {
            pushToast({
              tone: 'success',
              title: 'Task completed',
              message: `${task.projectKey} · ${task.title}`,
            });
          }
        },
        (moveError: unknown) => {
          pushToast({
            tone: 'error',
            title: 'Couldn’t move task',
            message: getErrorMessage(moveError),
          });
        },
      );
    },
    [data, moveTask, pushToast],
  );

  const handleAddComment = useCallback(
    async (taskId: string, body: string): Promise<TaskComment> => addComment(taskId, body),
    [addComment],
  );

  const handleCreateProject = useCallback(
    async (input: ProjectInput) => {
      const project = await createProject(input);
      pushToast({
        tone: 'success',
        title: 'Project created',
        message: `${project.key} · ${project.name}`,
      });
    },
    [createProject, pushToast],
  );

  const handleUpdateProject = useCallback(
    async (id: string, patch: ProjectPatch) => {
      const project = await updateProject(id, patch);
      pushToast({ tone: 'success', title: 'Project updated', message: project.name });
    },
    [pushToast, updateProject],
  );

  const handleDeleteProject = useCallback(
    (project: Project) =>
      askConfirm(
        {
          title: 'Delete this project?',
          message:
            project.taskCount > 0
              ? `“${project.name}” and its ${project.taskCount} ${
                  project.taskCount === 1 ? 'task' : 'tasks'
                } (including comments) will be permanently removed. This can’t be undone.`
              : `“${project.name}” will be permanently removed. This can’t be undone.`,
          confirmLabel: 'Delete project',
          tone: 'danger',
        },
        async () => {
          await deleteProject(project.id);
          setFilters((previous) =>
            previous.projectId === project.id ? { ...previous, projectId: '' } : previous,
          );
          setTaskModal((previous) => {
            if (previous?.mode !== 'edit' || !previous.taskId) return previous;
            const owningTask = data?.tasks.find((task) => task.id === previous.taskId);
            return owningTask?.projectId === project.id ? null : previous;
          });
          pushToast({ tone: 'success', title: 'Project deleted', message: project.name });
        },
      ),
    [askConfirm, data, deleteProject, pushToast],
  );

  // ---------------------------------------------------- keyboard shortcuts
  const modalLayerOpen = Boolean(taskModal || projectModal || confirmState || paletteOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      );
      const key = event.key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && !event.altKey && key === 'k') {
        event.preventDefault();
        if (!taskModal && !projectModal && !confirmState) {
          setPaletteOpen((previous) => !previous);
        }
        return;
      }

      if (!typing && !modalLayerOpen && key === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        openNewTask();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState, modalLayerOpen, openNewTask, paletteOpen, projectModal, taskModal]);

  // ------------------------------------------------------------ boot / error
  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await refresh();
    } catch {
      // useWorkspace already exposes the error, so the screen updates itself.
    } finally {
      setRetrying(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <div className="boot-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <strong className="boot-title">OpsBoard</strong>
        <p className="boot-text">Connecting to the sprint command center…</p>
        <span className="boot-loader" aria-hidden="true" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="boot-screen boot-error" role="alert">
        <span className="boot-error-icon" aria-hidden="true">
          <WifiOff size={26} />
        </span>
        <strong className="boot-title">Can’t reach the workspace</strong>
        <p className="boot-text">
          {error ?? 'The OpsBoard API did not respond. Check that the backend service is running.'}
        </p>
        <button type="button" className="btn btn-primary" onClick={() => void handleRetry()} disabled={retrying}>
          <RefreshCw size={16} className={retrying ? 'spin' : undefined} aria-hidden="true" />
          {retrying ? 'Reconnecting…' : 'Retry connection'}
        </button>
        <p className="boot-hint">
          Local dev? Start the API on <code>localhost:4000</code> and Vite proxies <code>/api</code> to it.
        </p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <Sidebar
        view={view}
        onNavigate={navigate}
        meta={data.meta}
        openTasks={openTasks}
        activeProjects={activeProjects}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <div className={`top-progress ${refreshing ? 'is-active' : ''}`} aria-hidden="true" />
        <Topbar
          view={view}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onNewTask={() => openNewTask()}
        />

        <main className="app-content" id="main-content" tabIndex={-1}>
          {view === 'overview' ? (
            <OverviewView
              data={data}
              onNewProject={openNewProject}
              onOpenTask={openTask}
              onNavigate={navigate}
              onOpenProjectTasks={openProjectTasks}
            />
          ) : null}

          {view === 'board' ? (
            <BoardView
              tasks={data.tasks}
              projects={data.projects}
              members={data.members}
              filters={filters}
              onFiltersChange={setFilters}
              onOpenTask={openTask}
              onNewTask={openNewTask}
              onMoveTask={handleMoveTask}
            />
          ) : null}

          {view === 'projects' ? (
            <ProjectsView
              projects={data.projects}
              onNewProject={openNewProject}
              onEditProject={(project) =>
                setProjectModal({ mode: 'edit', projectId: project.id })
              }
              onDeleteProject={handleDeleteProject}
              onOpenProjectTasks={openProjectTasks}
            />
          ) : null}

          {view === 'insights' ? <InsightsView insights={data.insights} /> : null}

          {view === 'activity' ? (
            <ActivityView activity={data.activity} taskIds={taskIds} onOpenTask={openTask} />
          ) : null}
        </main>
      </div>

      {taskModal && (taskModal.mode === 'create' || editingTask) ? (
        <TaskModal
          key={`task-${taskModal.mode}-${editingTask?.id ?? 'new'}-${taskModal.initialStatus ?? 'default'}`}
          mode={taskModal.mode}
          task={editingTask}
          initialStatus={taskModal.initialStatus}
          projects={data.projects}
          members={data.members}
          onClose={() => setTaskModal(null)}
          onCreate={handleCreateTask}
          onUpdate={handleUpdateTask}
          onDelete={handleDeleteTask}
          onAddComment={handleAddComment}
        />
      ) : null}

      {projectModal && (projectModal.mode === 'create' || editingProject) ? (
        <ProjectModal
          key={`project-${projectModal.mode}-${editingProject?.id ?? 'new'}`}
          mode={projectModal.mode}
          project={editingProject}
          onClose={() => setProjectModal(null)}
          onCreate={handleCreateProject}
          onUpdate={handleUpdateProject}
        />
      ) : null}

      <ConfirmDialog
        options={confirmState?.options ?? null}
        busy={confirmBusy}
        onConfirm={() => void handleConfirm()}
        onCancel={cancelConfirm}
      />

      <CommandPalette
        open={paletteOpen}
        tasks={data.tasks}
        projects={data.projects}
        members={data.members}
        onClose={closePalette}
        onOpenTask={openTask}
        onOpenProjectTasks={openProjectTasks}
        onFilterByMember={filterByMember}
        onNavigate={navigate}
        onNewTask={() => openNewTask()}
        onNewProject={openNewProject}
        onRefresh={handleRefresh}
      />

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
