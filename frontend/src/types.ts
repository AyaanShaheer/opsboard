export type TaskStatus = 'backlog' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type View = 'overview' | 'board' | 'projects' | 'insights' | 'activity';
export type ActivityFilter = 'all' | 'tasks' | 'projects' | 'comments';

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  color: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
  taskCount: number;
  doneCount: number;
  openCount: number;
  lastActivityAt: string | null;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  color: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  tags: string[];
  position: number;
  projectId: string;
  projectName: string;
  projectKey: string;
  projectColor: string;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeRole: string | null;
  assigneeColor: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  commentCount: number;
}

export interface TaskComment {
  id: string;
  taskId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export type ActivityAction =
  | 'created'
  | 'updated'
  | 'moved'
  | 'completed'
  | 'reopened'
  | 'deleted'
  | 'commented'
  | 'project_created'
  | 'project_updated'
  | 'project_deleted';

export interface ActivityItem {
  id: string;
  action: ActivityAction;
  taskId: string | null;
  taskTitle: string | null;
  projectId: string | null;
  projectName: string;
  projectKey: string;
  projectColor: string | null;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  detail: string | null;
  actor: string;
  createdAt: string;
}

export interface StatusCount {
  status: TaskStatus;
  count: number;
}

export interface PriorityCount {
  priority: TaskPriority;
  total: number;
  open: number;
}

export interface ProjectProgress {
  id: string;
  name: string;
  key: string;
  color: string;
  status: 'active' | 'archived';
  total: number;
  done: number;
  overdue: number;
}

export interface Workload {
  id: string;
  name: string;
  role: string;
  color: string;
  open: number;
  done: number;
  overdue: number;
  highPriority: number;
}

export interface TrendPoint {
  date: string;
  created: number;
  completed: number;
}

export interface InsightsTotals {
  totalTasks: number;
  done: number;
  inProgress: number;
  review: number;
  backlog: number;
  overdue: number;
  dueToday: number;
  doneWithDue: number;
  doneOnTime: number;
  avgCycleDays: number;
  activeProjects: number;
  open: number;
  completionRate: number;
  onTimeRate: number | null;
}

export interface Insights {
  generatedAt: string;
  totals: InsightsTotals;
  statusCounts: StatusCount[];
  priorityCounts: PriorityCount[];
  projectProgress: ProjectProgress[];
  workload: Workload[];
  trend: TrendPoint[];
}

export interface Meta {
  service: string;
  version: string;
  environment: string;
  podName: string;
  hostname: string;
  nodeVersion: string;
  platform: string;
  region: string | null;
  startedAt: string;
  uptimeSeconds: number;
  dbOk: boolean;
  dbLatencyMs: number | null;
  timestamp: string;
}

export interface Health {
  status: string;
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface TaskInput {
  title: string;
  description: string;
  projectId: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string | null;
  tags: string[];
}

export type TaskPatch = Partial<TaskInput>;

export interface ProjectInput {
  name: string;
  key: string;
  description: string;
  color: string;
}

export type ProjectPatch = Partial<ProjectInput & { status: 'active' | 'archived' }>;

export interface BoardFilters {
  search: string;
  projectId: string;
  assigneeId: string;
  priority: '' | TaskPriority;
}

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
}

export interface TaskModalState {
  mode: 'create' | 'edit';
  taskId?: string;
  initialStatus?: TaskStatus;
}

export interface ProjectModalState {
  mode: 'create' | 'edit';
  projectId?: string;
}
