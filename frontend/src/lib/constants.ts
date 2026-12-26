import type { BoardFilters, TaskPriority, TaskStatus, View } from '../types';

export interface StatusMeta {
  id: TaskStatus;
  label: string;
  hint: string;
  color: string;
}

export const STATUS_COLUMNS: StatusMeta[] = [
  { id: 'backlog', label: 'Backlog', hint: 'Queued and ready to pick up', color: '#94a3b8' },
  { id: 'in_progress', label: 'In Progress', hint: 'Actively being worked on', color: '#60a5fa' },
  { id: 'review', label: 'In Review', hint: 'Waiting on feedback or checks', color: '#fbbf24' },
  { id: 'done', label: 'Done', hint: 'Shipped and verified', color: '#b8f24a' },
];

export const STATUS_BY_ID: Record<TaskStatus, StatusMeta> = Object.fromEntries(
  STATUS_COLUMNS.map((status) => [status.id, status]),
) as Record<TaskStatus, StatusMeta>;

export const PRIORITY_META: Record<TaskPriority, { label: string; color: string; rank: number }> = {
  urgent: { label: 'Urgent', color: '#f87171', rank: 0 },
  high: { label: 'High', color: '#fb923c', rank: 1 },
  medium: { label: 'Medium', color: '#fbbf24', rank: 2 },
  low: { label: 'Low', color: '#60a5fa', rank: 3 },
};

export const PRIORITY_ORDER: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

export const PROJECT_COLOR_PALETTE = [
  '#b8f24a',
  '#2dd4bf',
  '#60a5fa',
  '#c084fc',
  '#f472b6',
  '#fb923c',
  '#fbbf24',
  '#f87171',
];

export const DEFAULT_FILTERS: BoardFilters = {
  search: '',
  projectId: '',
  assigneeId: '',
  priority: '',
};

export const VIEW_META: Record<View, { title: string; subtitle: string }> = {
  overview: { title: 'Overview', subtitle: 'Workspace pulse' },
  board: { title: 'Sprint Board', subtitle: 'Plan, drag and ship' },
  projects: { title: 'Projects', subtitle: 'Portfolio workspaces' },
  insights: { title: 'Insights', subtitle: 'Delivery analytics' },
  activity: { title: 'Activity', subtitle: 'Audit trail & events' },
};

export const NAV_ITEMS: Array<{ id: View; label: string; shortcut?: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'board', label: 'Sprint Board' },
  { id: 'projects', label: 'Projects' },
  { id: 'insights', label: 'Insights' },
  { id: 'activity', label: 'Activity' },
];

export const ACTOR_COLORS: Record<string, string> = {
  'Maya Chen': '#2dd4bf',
  'Arjun Rao': '#60a5fa',
  'Sara Khan': '#f472b6',
  'Leo Martins': '#fbbf24',
  'Nina Patel': '#c084fc',
  'Tom Becker': '#fb923c',
  You: '#b8f24a',
};

const AVATAR_FALLBACKS = ['#2dd4bf', '#60a5fa', '#f472b6', '#fbbf24', '#c084fc', '#fb923c', '#b8f24a'];

export function colorForActor(name: string): string {
  if (ACTOR_COLORS[name]) return ACTOR_COLORS[name];
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return AVATAR_FALLBACKS[hash % AVATAR_FALLBACKS.length];
}
