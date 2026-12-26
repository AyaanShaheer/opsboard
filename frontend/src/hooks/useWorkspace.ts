import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../lib/api';
import type {
  ActivityItem,
  Insights,
  Member,
  Meta,
  Project,
  ProjectInput,
  ProjectPatch,
  Task,
  TaskComment,
  TaskInput,
  TaskPatch,
  TaskStatus,
} from '../types';

export interface WorkspaceData {
  projects: Project[];
  members: Member[];
  tasks: Task[];
  activity: ActivityItem[];
  insights: Insights;
  meta: Meta;
}

export interface UseWorkspaceResult {
  data: WorkspaceData | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: (options?: { silent?: boolean }) => Promise<void>;
  createTask: (input: TaskInput) => Promise<Task>;
  updateTask: (id: string, patch: TaskPatch) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  moveTask: (id: string, status: TaskStatus) => Promise<void>;
  addComment: (taskId: string, body: string) => Promise<TaskComment>;
  createProject: (input: ProjectInput) => Promise<Project>;
  updateProject: (id: string, patch: ProjectPatch) => Promise<Project>;
  deleteProject: (id: string) => Promise<void>;
}

async function fetchWorkspace(): Promise<WorkspaceData> {
  const [projects, members, tasks, activity, insights, meta] = await Promise.all([
    api.getProjects(),
    api.getMembers(),
    api.getTasks(),
    api.getActivity(100),
    api.getInsights(),
    api.getMeta(),
  ]);
  return { projects, members, tasks, activity, insights, meta };
}

/**
 * Owns all server state for OpsBoard. Mutations commit through the API and then
 * refresh every derived view (projects, insights, activity, cluster meta).
 */
export function useWorkspace(): UseWorkspaceResult {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef<WorkspaceData | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyData = useCallback((next: WorkspaceData) => {
    dataRef.current = next;
    if (mountedRef.current) setData(next);
  }, []);

  const refresh = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (options.silent) setRefreshing(true);
      try {
        const next = await fetchWorkspace();
        applyData(next);
        if (mountedRef.current) setError(null);
      } catch (refreshError) {
        if (mountedRef.current && !dataRef.current) {
          setError(getErrorMessage(refreshError));
        }
        throw refreshError;
      } finally {
        if (mountedRef.current) setRefreshing(false);
      }
    },
    [applyData],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await fetchWorkspace();
        if (cancelled) return;
        applyData(next);
        setError(null);
      } catch (initialError) {
        if (!cancelled) setError(getErrorMessage(initialError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyData]);

  // Poll pod identity + DB latency separately so the cluster card stays live
  // without re-fetching the whole workspace every 15 seconds.
  useEffect(() => {
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const meta = await api.getMeta();
        if (cancelled) return;
        const current = dataRef.current;
        if (!current) return;
        applyData({ ...current, meta });
      } catch {
        // Keep the last known telemetry. The next poll recovers automatically.
      }
    }, 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [applyData]);

  const createTask = useCallback(
    async (input: TaskInput) => {
      const task = await api.createTask(input);
      await refresh({ silent: true });
      return task;
    },
    [refresh],
  );

  const updateTask = useCallback(
    async (id: string, patch: TaskPatch) => {
      const task = await api.updateTask(id, patch);
      await refresh({ silent: true });
      return task;
    },
    [refresh],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      await api.deleteTask(id);
      await refresh({ silent: true });
    },
    [refresh],
  );

  const moveTask = useCallback(
    async (id: string, status: TaskStatus) => {
      const previous = dataRef.current;
      if (!previous) return;

      const existing = previous.tasks.find((task) => task.id === id);
      if (!existing || existing.status === status) return;

      const optimistic: WorkspaceData = {
        ...previous,
        tasks: previous.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                status,
                completedAt: status === 'done' ? new Date().toISOString() : null,
              }
            : task,
        ),
      };
      applyData(optimistic);

      try {
        await api.updateTask(id, { status });
      } catch (moveError) {
        applyData(previous);
        throw moveError;
      }

      try {
        await refresh({ silent: true });
      } catch {
        // The move is already committed. Keep the optimistic state and let the
        // next refresh reconcile derived counts if the network hiccups.
      }
    },
    [applyData, refresh],
  );

  const addComment = useCallback(
    async (taskId: string, body: string) => {
      const comment = await api.addComment(taskId, body);
      await refresh({ silent: true });
      return comment;
    },
    [refresh],
  );

  const createProject = useCallback(
    async (input: ProjectInput) => {
      const project = await api.createProject(input);
      await refresh({ silent: true });
      return project;
    },
    [refresh],
  );

  const updateProject = useCallback(
    async (id: string, patch: ProjectPatch) => {
      const project = await api.updateProject(id, patch);
      await refresh({ silent: true });
      return project;
    },
    [refresh],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      await api.deleteProject(id);
      await refresh({ silent: true });
    },
    [refresh],
  );

  return {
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
  };
}
