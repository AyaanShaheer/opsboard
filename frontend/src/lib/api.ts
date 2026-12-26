import type {
  ActivityItem,
  Health,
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
} from '../types';

// Empty values (e.g. an unset Docker build arg) fall back to the same-origin /api proxy.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Array<{ path: string; message: string }>;
  requestId?: string;

  constructor(
    message: string,
    status: number,
    code: string,
    details?: Array<{ path: string; message: string }>,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Cannot reach the OpsBoard API. Check that the backend is running, then retry.',
      0,
      'NETWORK_ERROR',
    );
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorPayload = (payload as { error?: { message?: string; code?: string; details?: Array<{ path: string; message: string }>; requestId?: string } } | null)?.error;
    throw new ApiError(
      errorPayload?.message ?? `Request failed with status ${response.status}`,
      response.status,
      errorPayload?.code ?? 'REQUEST_FAILED',
      errorPayload?.details,
      errorPayload?.requestId ?? response.headers.get('x-request-id') ?? undefined,
    );
  }

  return payload as T;
}

export const api = {
  getHealth: () => request<Health>('/health'),
  getMeta: () => request<Meta>('/meta'),

  getProjects: async () => (await request<{ projects: Project[] }>('/projects')).projects,
  createProject: async (input: ProjectInput) =>
    (await request<{ project: Project }>('/projects', { method: 'POST', body: input })).project,
  updateProject: async (id: string, patch: ProjectPatch) =>
    (await request<{ project: Project }>(`/projects/${id}`, { method: 'PATCH', body: patch })).project,
  deleteProject: (id: string) => request<void>(`/projects/${id}`, { method: 'DELETE' }),

  getMembers: async () => (await request<{ members: Member[] }>('/members')).members,
  getTasks: async () => (await request<{ tasks: Task[] }>('/tasks')).tasks,
  createTask: async (input: TaskInput) =>
    (await request<{ task: Task }>('/tasks', { method: 'POST', body: input })).task,
  updateTask: async (id: string, patch: TaskPatch) =>
    (await request<{ task: Task }>(`/tasks/${id}`, { method: 'PATCH', body: patch })).task,
  deleteTask: (id: string) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),

  getComments: async (taskId: string) =>
    (await request<{ comments: TaskComment[] }>(`/tasks/${taskId}/comments`)).comments,
  addComment: async (taskId: string, body: string) =>
    (await request<{ comment: TaskComment }>(`/tasks/${taskId}/comments`, {
      method: 'POST',
      body: { body },
    })).comment,

  getActivity: async (limit = 40) =>
    (await request<{ activity: ActivityItem[] }>(`/activity?limit=${limit}`)).activity,
  getInsights: () => request<Insights>('/insights'),
};
