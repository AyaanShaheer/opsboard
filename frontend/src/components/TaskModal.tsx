import { useCallback, useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ListTodo,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  Member,
  Project,
  Task,
  TaskComment,
  TaskInput,
  TaskPatch,
  TaskPriority,
  TaskStatus,
} from '../types';
import { ApiError, api, getErrorMessage } from '../lib/api';
import {
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_COLUMNS,
  colorForActor,
} from '../lib/constants';
import {
  formatDateTime,
  formatRelativeTime,
  parseTagsInput,
} from '../lib/format';
import { Avatar, ModalHeader, ModalShell, Spinner } from './ui';

interface TaskModalProps {
  mode: 'create' | 'edit';
  task?: Task | null;
  initialStatus?: TaskStatus;
  projects: Project[];
  members: Member[];
  onClose: () => void;
  onCreate: (input: TaskInput) => Promise<void>;
  onUpdate: (id: string, patch: TaskPatch) => Promise<void>;
  onDelete: (task: Task) => Promise<boolean>;
  onAddComment: (taskId: string, body: string) => Promise<TaskComment>;
}

const TASK_FIELD_KEYS = new Set([
  'title',
  'description',
  'projectId',
  'status',
  'priority',
  'assigneeId',
  'dueDate',
  'tags',
]);

export function TaskModal({
  mode,
  task = null,
  initialStatus,
  projects,
  members,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onAddComment,
}: TaskModalProps) {
  const isEdit = mode === 'edit' && Boolean(task);

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [projectId, setProjectId] = useState(
    task?.projectId ?? projects.find((project) => project.status === 'active')?.id ?? projects[0]?.id ?? '',
  );
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus ?? 'backlog');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');
  const [tagsInput, setTagsInput] = useState(task?.tags.join(', ') ?? '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(isEdit);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const taskId = task?.id;

  useEffect(() => {
    if (!isEdit || !taskId) return undefined;
    let cancelled = false;
    setCommentsLoading(true);
    (async () => {
      try {
        const list = await api.getComments(taskId);
        if (!cancelled) {
          setComments(list);
          setCommentsError(null);
        }
      } catch (error) {
        if (!cancelled) setCommentsError(getErrorMessage(error));
      } finally {
        if (!cancelled) setCommentsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, taskId]);

  const requestClose = useCallback(() => {
    if (saving || deleting) return;
    onClose();
  }, [deleting, onClose, saving]);

  const clearFieldError = (field: string) => {
    setFieldErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || deleting) return;

    const errors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) errors.title = 'Give the task a clear title (at least 3 characters).';
    if (trimmedTitle.length > 160) errors.title = 'Keep the title under 160 characters.';
    if (!projectId) errors.projectId = 'Choose a project for this task.';
    if (description.trim().length > 4000) errors.description = 'Keep the description under 4000 characters.';
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    const input: TaskInput = {
      title: trimmedTitle,
      description: description.trim(),
      projectId,
      status,
      priority,
      assigneeId: assigneeId || null,
      dueDate: dueDate || null,
      tags: parseTagsInput(tagsInput),
    };

    setSaving(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (isEdit && task) await onUpdate(task.id, input);
      else await onCreate(input);
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};
        for (const detail of error.details ?? []) {
          if (TASK_FIELD_KEYS.has(detail.path)) nextFieldErrors[detail.path] = detail.message;
        }
        setFieldErrors(nextFieldErrors);
      }
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task || saving || deleting) return;
    setDeleting(true);
    setFormError(null);
    try {
      const deleted = await onDelete(task);
      if (deleted) onClose();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleAddComment = async () => {
    if (!task || submittingComment) return;
    const body = commentText.trim();
    if (!body) return;
    setSubmittingComment(true);
    setCommentsError(null);
    try {
      const comment = await onAddComment(task.id, body);
      setComments((previous) => [...previous, comment]);
      setCommentText('');
    } catch (error) {
      setCommentsError(getErrorMessage(error));
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleCommentKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleAddComment();
    }
  };

  const busy = saving || deleting;

  return (
    <ModalShell onClose={requestClose} labelledBy="task-modal-title" className="task-modal">
      <ModalHeader
        titleId="task-modal-title"
        title={isEdit ? 'Task details' : 'Create a new task'}
        subtitle={
          isEdit && task
            ? `${task.projectKey} · ${task.projectName} — created ${formatDateTime(task.createdAt)}`
            : 'Capture the work, assign an owner and give it a deadline.'
        }
        onClose={requestClose}
        icon={<ListTodo size={19} aria-hidden="true" />}
      />

      <div className="modal-body">
        {formError ? (
          <div className="form-banner is-error" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <form id="task-form" className="task-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="task-title">Title</label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearFieldError('title');
              }}
              placeholder="e.g. Add readiness probe to the payments API"
              maxLength={160}
              autoFocus
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'task-title-error' : undefined}
            />
            {fieldErrors.title ? (
              <p className="field-error" id="task-title-error" role="alert">
                {fieldErrors.title}
              </p>
            ) : (
              <p className="field-hint">Start with a verb and name the outcome.</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="task-description">
              Description <span className="label-optional">optional</span>
            </label>
            <textarea
              id="task-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError('description');
              }}
              placeholder="Context, acceptance criteria, links to dashboards or rollout notes…"
              rows={3}
              maxLength={4000}
              aria-invalid={Boolean(fieldErrors.description)}
            />
            {fieldErrors.description ? (
              <p className="field-error" role="alert">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="form-row form-row-2">
            <div className="form-field">
              <label htmlFor="task-project">Project</label>
              <select
                id="task-project"
                value={projectId}
                onChange={(event) => {
                  setProjectId(event.target.value);
                  clearFieldError('projectId');
                }}
                aria-invalid={Boolean(fieldErrors.projectId)}
              >
                {projects.length === 0 ? <option value="">No projects available</option> : null}
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.key} · {project.name}
                    {project.status === 'archived' ? ' (archived)' : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.projectId ? (
                <p className="field-error" role="alert">
                  {fieldErrors.projectId}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as TaskStatus);
                  clearFieldError('status');
                }}
              >
                {STATUS_COLUMNS.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="form-field">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={priority}
                onChange={(event) => {
                  setPriority(event.target.value as TaskPriority);
                  clearFieldError('priority');
                }}
              >
                {PRIORITY_ORDER.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_META[value].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="task-assignee">Assignee</label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(event) => {
                  setAssigneeId(event.target.value);
                  clearFieldError('assigneeId');
                }}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="task-due-date">Due date</label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                  clearFieldError('dueDate');
                }}
                aria-invalid={Boolean(fieldErrors.dueDate)}
              />
              {fieldErrors.dueDate ? (
                <p className="field-error" role="alert">
                  {fieldErrors.dueDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="task-tags">
              Tags <span className="label-optional">comma separated · up to 8</span>
            </label>
            <input
              id="task-tags"
              type="text"
              value={tagsInput}
              onChange={(event) => {
                setTagsInput(event.target.value);
                clearFieldError('tags');
              }}
              placeholder="kubernetes, security, backend"
              aria-invalid={Boolean(fieldErrors.tags)}
            />
            {fieldErrors.tags ? (
              <p className="field-error" role="alert">
                {fieldErrors.tags}
              </p>
            ) : parseTagsInput(tagsInput).length > 0 ? (
              <div className="tag-preview" aria-label="Tags preview">
                {parseTagsInput(tagsInput).map((tag) => (
                  <span className="tag-pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="field-hint">Tags make tasks easy to find and filter later.</p>
            )}
          </div>
        </form>

        {isEdit && task ? (
          <section className="comments-section" aria-label="Task comments">
            <div className="comments-head">
              <h3>
                <MessageSquare size={16} aria-hidden="true" />
                Comments
                <span className="comments-count">{comments.length}</span>
              </h3>
              <span className="comments-sync">
                {task.commentCount === comments.length ? 'Up to date' : 'Syncing…'}
              </span>
            </div>

            {commentsLoading ? (
              <div className="comments-loading">
                <Spinner label="Loading comments" />
                <span>Loading comments…</span>
              </div>
            ) : comments.length === 0 ? (
              <p className="comments-empty">
                No comments yet. Drop a blocker, a decision or a handoff note below.
              </p>
            ) : (
              <ul className="comment-list">
                {comments.map((comment) => (
                  <li className="comment-item" key={comment.id}>
                    <Avatar
                      name={comment.authorName}
                      color={colorForActor(comment.authorName)}
                      size="sm"
                    />
                    <div className="comment-bubble">
                      <div className="comment-meta">
                        <strong>{comment.authorName}</strong>
                        <span className="comment-role">{comment.authorRole}</span>
                        <time dateTime={comment.createdAt}>{formatRelativeTime(comment.createdAt)}</time>
                      </div>
                      <p>{comment.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="comment-composer">
              <Avatar name="Ops Lead" color="#b8f24a" size="sm" />
              <input
                type="text"
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                onKeyDown={handleCommentKeyDown}
                placeholder="Add a comment…"
                aria-label="Add a comment"
                maxLength={1000}
                disabled={submittingComment}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleAddComment()}
                disabled={!commentText.trim() || submittingComment}
              >
                <Send size={14} aria-hidden="true" />
                {submittingComment ? 'Sending…' : 'Send'}
              </button>
            </div>
            {commentsError ? (
              <p className="field-error" role="alert">
                {commentsError}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      <footer className="modal-footer">
        <div className="modal-footer-left">
          {isEdit && task ? (
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => void handleDelete()}
              disabled={busy}
            >
              <Trash2 size={15} aria-hidden="true" />
              {deleting ? 'Deleting…' : 'Delete task'}
            </button>
          ) : null}
        </div>
        <div className="modal-footer-right">
          <button type="button" className="btn btn-secondary" onClick={requestClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="task-form" className="btn btn-primary" disabled={busy}>
            {isEdit ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </footer>
    </ModalShell>
  );
}
