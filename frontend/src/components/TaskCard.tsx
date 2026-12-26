import type { DragEvent, KeyboardEvent } from 'react';
import { CalendarDays, GripVertical, MessageSquare } from 'lucide-react';
import type { Task } from '../types';
import { getDueInfo } from '../lib/format';
import { Avatar, PriorityBadge, ProjectTag } from './ui';

interface TaskCardProps {
  task: Task;
  isDragging: boolean;
  onOpen: (taskId: string) => void;
  onDragStart: (event: DragEvent<HTMLElement>, taskId: string) => void;
  onDragEnd: () => void;
}

export function TaskCard({ task, isDragging, onOpen, onDragStart, onDragEnd }: TaskCardProps) {
  const due = getDueInfo(task.dueDate, task.status);
  const visibleTags = task.tags.slice(0, 2);
  const hiddenTags = task.tags.length - visibleTags.length;

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(task.id);
    }
  };

  return (
    <article
      className={`task-card ${isDragging ? 'is-dragging' : ''}`.trim()}
      draggable
      onDragStart={(event) => onDragStart(event, task.id)}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(task.id)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`Open task: ${task.title}`}
      data-task-id={task.id}
    >
      <div className="task-card-top">
        <ProjectTag
          projectKey={task.projectKey}
          projectName={task.projectName}
          color={task.projectColor}
        />
        <div className="task-card-top-right">
          <PriorityBadge priority={task.priority} compact />
          <GripVertical size={15} className="task-card-grip" aria-hidden="true" />
        </div>
      </div>

      <h4 className="task-card-title">{task.title}</h4>

      {task.description ? <p className="task-card-desc">{task.description}</p> : null}

      {task.tags.length > 0 ? (
        <div className="task-card-tags">
          {visibleTags.map((tag) => (
            <span className="tag-pill" key={tag}>
              {tag}
            </span>
          ))}
          {hiddenTags > 0 ? <span className="tag-pill tag-pill-more">+{hiddenTags}</span> : null}
        </div>
      ) : null}

      <footer className="task-card-foot">
        <div className="task-card-foot-left">
          {task.dueDate ? (
            <span className={`due-chip due-chip-${due.tone}`}>
              <CalendarDays size={13} aria-hidden="true" />
              {due.label}
            </span>
          ) : null}
          {task.commentCount > 0 ? (
            <span className="comment-count" title={`${task.commentCount} comments`}>
              <MessageSquare size={13} aria-hidden="true" />
              {task.commentCount}
            </span>
          ) : null}
        </div>
        {task.assigneeName && task.assigneeColor ? (
          <Avatar name={task.assigneeName} color={task.assigneeColor} size="sm" />
        ) : (
          <span className="avatar avatar-sm avatar-unassigned" title="Unassigned" aria-label="Unassigned">
            —
          </span>
        )}
      </footer>
    </article>
  );
}
