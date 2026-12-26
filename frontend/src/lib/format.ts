import type { ActivityItem, Task, TaskPriority, TaskStatus } from '../types';
import { PRIORITY_META, STATUS_BY_ID } from './constants';

const DAY_MS = 86_400_000;

const shortDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const fullDateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const dayNumberFormatter = new Intl.DateTimeFormat('en-US', { day: 'numeric' });

export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function startOfToday(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatShortDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseDateOnly(value) : value;
  return shortDateFormatter.format(date);
}

export function formatLongDate(value: string | Date): string {
  const date = typeof value === 'string' ? parseDateOnly(value) : value;
  return longDateFormatter.format(date);
}

export function formatFullDate(value: Date): string {
  return fullDateFormatter.format(value);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function getGreeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export interface DueInfo {
  label: string;
  tone: 'overdue' | 'today' | 'soon' | 'normal' | 'none';
  days: number | null;
}

export function getDueInfo(dueDate: string | null, status?: TaskStatus): DueInfo {
  if (!dueDate) return { label: 'No due date', tone: 'none', days: null };

  if (status === 'done') {
    return { label: formatShortDate(dueDate), tone: 'normal', days: 0 };
  }

  const due = parseDateOnly(dueDate);
  const today = startOfToday();
  const days = Math.round((due.getTime() - today.getTime()) / DAY_MS);

  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      label: overdueDays === 1 ? '1d overdue' : `${overdueDays}d overdue`,
      tone: 'overdue',
      days,
    };
  }
  if (days === 0) return { label: 'Due today', tone: 'today', days };
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon', days };
  if (days <= 7) return { label: `Due in ${days}d`, tone: 'soon', days };
  return { label: formatShortDate(dueDate), tone: 'normal', days };
}

export function formatRelativeTime(iso: string, now = Date.now()): string {
  const timestamp = new Date(iso).getTime();
  const diffSeconds = Math.round((now - timestamp) / 1000);
  if (Number.isNaN(timestamp)) return '';
  if (diffSeconds < 45) return 'just now';
  if (diffSeconds < 3600) return `${Math.max(1, Math.round(diffSeconds / 60))}m ago`;
  if (diffSeconds < 86_400) return `${Math.round(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604_800) return `${Math.round(diffSeconds / 86_400)}d ago`;
  return formatShortDate(new Date(timestamp));
}

export function statusLabel(status: TaskStatus | null | undefined): string {
  return status ? STATUS_BY_ID[status].label : 'Unknown';
}

export function priorityLabel(priority: TaskPriority): string {
  return PRIORITY_META[priority].label;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function withAlpha(hex: string, opacity: number): string {
  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${alpha}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function deriveProjectKey(name: string): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 6);

  const initialsOnly = words
    .map((word) => word[0])
    .join('')
    .slice(0, 6);
  if (initialsOnly.length >= 2) return initialsOnly;
  return words.join('').slice(0, 6);
}

export function sanitizeProjectKey(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function parseTagsInput(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of value.split(',')) {
    const tag = raw.trim().slice(0, 24);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length === 8) break;
  }
  return tags;
}

export function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86_400)}d`;
}

export function sortTasksByUrgency(tasks: Task[]): Task[] {
  const today = startOfToday().getTime();
  return [...tasks].sort((a, b) => {
    const dueA = a.dueDate ? parseDateOnly(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
    const dueB = b.dueDate ? parseDateOnly(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
    const weightedA = dueA === Number.POSITIVE_INFINITY ? dueA : dueA - (PRIORITY_META[a.priority].rank === 0 ? DAY_MS : 0);
    const weightedB = dueB === Number.POSITIVE_INFINITY ? dueB : dueB - (PRIORITY_META[b.priority].rank === 0 ? DAY_MS : 0);
    const overdueA = dueA < today ? -1 : 0;
    const overdueB = dueB < today ? -1 : 0;
    if (overdueA !== overdueB) return overdueA - overdueB;
    if (weightedA !== weightedB) return weightedA - weightedB;
    return PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
  });
}

export interface FilteredTaskResult {
  tasks: Task[];
  activeFilterCount: number;
}

export function filterTasks(
  tasks: Task[],
  filters: { search: string; projectId: string; assigneeId: string; priority: string },
): FilteredTaskResult {
  const query = filters.search.trim().toLowerCase();
  const activeFilterCount = [filters.search.trim(), filters.projectId, filters.assigneeId, filters.priority].filter(Boolean).length;

  const filtered = tasks.filter((task) => {
    if (filters.projectId && task.projectId !== filters.projectId) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.assigneeId === 'unassigned') {
      if (task.assigneeId) return false;
    } else if (filters.assigneeId && task.assigneeId !== filters.assigneeId) {
      return false;
    }
    if (query) {
      const haystack = [
        task.title,
        task.description,
        task.projectName,
        task.projectKey,
        task.assigneeName ?? '',
        ...task.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return { tasks: filtered, activeFilterCount };
}

export interface ActivityGroup {
  key: string;
  label: string;
  items: ActivityItem[];
}

export function groupActivityByDay(items: ActivityItem[], now = new Date()): ActivityGroup[] {
  const today = startOfToday(now);
  const yesterday = addDays(today, -1);
  const groups = new Map<string, ActivityGroup>();

  for (const item of items) {
    const date = new Date(item.createdAt);
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const key = toDateOnly(day);
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    let label: string;
    if (day.getTime() === today.getTime()) label = 'Today';
    else if (day.getTime() === yesterday.getTime()) label = 'Yesterday';
    else {
      const weekday = weekdayFormatter.format(day);
      const dayNumber = dayNumberFormatter.format(day);
      const month = shortDateFormatter.format(day).split(' ')[0];
      label = `${weekday}, ${dayNumber} ${month}`;
    }
    groups.set(key, { key, label, items: [item] });
  }

  return Array.from(groups.values());
}

export function activityMatchesFilter(item: ActivityItem, filter: 'all' | 'tasks' | 'projects' | 'comments'): boolean {
  if (filter === 'all') return true;
  if (filter === 'comments') return item.action === 'commented';
  if (filter === 'projects') return item.action.startsWith('project_');
  return !item.action.startsWith('project_') && item.action !== 'commented';
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
