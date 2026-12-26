import type { CSSProperties, ReactNode } from 'react';
import {
  ArrowRight,
  CheckCheck,
  FolderPlus,
  MessageSquare,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { ActivityAction, ActivityItem } from '../types';
import { formatRelativeTime, statusLabel, withAlpha } from '../lib/format';
import { ProjectTag } from './ui';

const ACTION_META: Record<ActivityAction, { icon: LucideIcon; color: string }> = {
  created: { icon: Plus, color: '#60a5fa' },
  updated: { icon: Pencil, color: '#a3b3c6' },
  moved: { icon: ArrowRight, color: '#fbbf24' },
  completed: { icon: CheckCheck, color: '#b8f24a' },
  reopened: { icon: RotateCw, color: '#fb923c' },
  deleted: { icon: Trash2, color: '#f87171' },
  commented: { icon: MessageSquare, color: '#c084fc' },
  project_created: { icon: FolderPlus, color: '#2dd4bf' },
  project_updated: { icon: Pencil, color: '#2dd4bf' },
  project_deleted: { icon: Trash2, color: '#f87171' },
};

const STRONG = ({ children }: { children: ReactNode }) => <strong>{children}</strong>;

function actionSentence(item: ActivityItem): ReactNode {
  const actor = <STRONG>{item.actor}</STRONG>;
  const task = item.taskTitle ? <STRONG>{item.taskTitle}</STRONG> : <STRONG>a task</STRONG>;
  const project = <STRONG>{item.projectName}</STRONG>;

  switch (item.action) {
    case 'created':
      return (
        <>
          {actor} created {task}
        </>
      );
    case 'updated':
      return (
        <>
          {actor} updated {task}
        </>
      );
    case 'moved':
      return (
        <>
          {actor} moved {task} from {statusLabel(item.fromStatus)} to {statusLabel(item.toStatus)}
        </>
      );
    case 'completed':
      return (
        <>
          {actor} completed {task}
        </>
      );
    case 'reopened':
      return (
        <>
          {actor} reopened {task}
        </>
      );
    case 'deleted':
      return (
        <>
          {actor} deleted {task}
        </>
      );
    case 'commented':
      return (
        <>
          {actor} commented on {task}
        </>
      );
    case 'project_created':
      return (
        <>
          {actor} created project {project}
        </>
      );
    case 'project_updated':
      return (
        <>
          {actor} updated project {project}
        </>
      );
    case 'project_deleted':
      return (
        <>
          {actor} deleted project {project}
        </>
      );
    default:
      return (
        <>
          {actor} updated {task}
        </>
      );
  }
}

export function ActivityRow({
  item,
  compact = false,
  onOpenTask,
  canOpenTask = false,
}: {
  item: ActivityItem;
  compact?: boolean;
  onOpenTask?: (taskId: string) => void;
  canOpenTask?: boolean;
}) {
  const meta = ACTION_META[item.action] ?? ACTION_META.updated;
  const Icon = meta.icon;
  const iconStyle = {
    '--activity-color': meta.color,
    '--activity-bg': withAlpha(meta.color, 0.12),
    '--activity-border': withAlpha(meta.color, 0.22),
  } as CSSProperties;

  const clickable = Boolean(canOpenTask && item.taskId && onOpenTask);
  const content = (
    <>
      <span className="activity-icon" style={iconStyle} aria-hidden="true">
        <Icon size={15} strokeWidth={2.1} />
      </span>
      <span className="activity-body">
        <span className="activity-sentence">{actionSentence(item)}</span>
        {item.detail ? (
          <span className={`activity-detail ${item.action === 'commented' ? 'is-quote' : ''}`}>
            {item.action === 'commented' ? `“${item.detail}”` : item.detail}
          </span>
        ) : null}
        <span className="activity-meta">
          <ProjectTag
            projectKey={item.projectKey}
            projectName={item.projectName}
            color={item.projectColor ?? '#64748b'}
          />
          <span className="activity-meta-sep" aria-hidden="true">
            ·
          </span>
          <time dateTime={item.createdAt}>{formatRelativeTime(item.createdAt)}</time>
        </span>
      </span>
    </>
  );

  if (clickable && onOpenTask && item.taskId) {
    return (
      <button
        type="button"
        className={`activity-row is-clickable ${compact ? 'is-compact' : ''}`.trim()}
        onClick={() => onOpenTask(item.taskId as string)}
      >
        {content}
      </button>
    );
  }

  return <div className={`activity-row ${compact ? 'is-compact' : ''}`.trim()}>{content}</div>;
}
