import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { TaskPriority, TaskStatus } from '../types';
import { PRIORITY_META, STATUS_BY_ID } from '../lib/constants';
import { initials, withAlpha } from '../lib/format';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export function Avatar({
  name,
  color,
  size = 'md',
  className = '',
}: {
  name: string;
  color: string;
  size?: AvatarSize;
  className?: string;
}) {
  return (
    <span
      className={`avatar avatar-${size} ${className}`.trim()}
      style={{
        backgroundColor: withAlpha(color, 0.16),
        color,
        borderColor: withAlpha(color, 0.38),
      }}
      title={name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function StatusPill({ status }: { status: TaskStatus }) {
  const meta = STATUS_BY_ID[status];
  const style = {
    '--pill-color': meta.color,
    '--pill-bg': withAlpha(meta.color, 0.11),
    '--pill-border': withAlpha(meta.color, 0.24),
  } as CSSProperties;

  return (
    <span className="status-pill" style={style}>
      <span className="status-pill-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({
  priority,
  compact = false,
}: {
  priority: TaskPriority;
  compact?: boolean;
}) {
  const meta = PRIORITY_META[priority];
  const style = {
    '--priority-color': meta.color,
    '--priority-bg': withAlpha(meta.color, 0.11),
    '--priority-border': withAlpha(meta.color, 0.25),
  } as CSSProperties;

  return (
    <span className={`priority-badge ${compact ? 'priority-badge-compact' : ''}`.trim()} style={style}>
      <span className="priority-badge-mark" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function ProjectTag({
  projectKey,
  projectName,
  color,
  showName = false,
}: {
  projectKey: string;
  projectName: string;
  color: string;
  showName?: boolean;
}) {
  return (
    <span className="project-tag" title={projectName}>
      <span className="project-tag-dot" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="project-tag-key">{projectKey}</span>
      {showName ? <span className="project-tag-name">{projectName}</span> : null}
    </span>
  );
}

export function ProgressBar({
  value,
  color = 'var(--accent)',
  thin = false,
  label,
}: {
  value: number;
  color?: string;
  thin?: boolean;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={`progress ${thin ? 'progress-thin' : ''}`.trim()}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
    >
      <span
        className="progress-fill"
        style={{ width: `${clamped}%`, backgroundColor: color, boxShadow: `0 0 12px ${withAlpha(color, 0.32)}` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{message}</p>
      {action ? <div className="empty-state-action">{action}</div> : null}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

let bodyLockCount = 0;
let previousBodyOverflow = '';

export function useBodyScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    if (bodyLockCount === 0) previousBodyOverflow = document.body.style.overflow;
    bodyLockCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      bodyLockCount = Math.max(0, bodyLockCount - 1);
      if (bodyLockCount === 0) document.body.style.overflow = previousBodyOverflow;
    };
  }, [active]);
}

// Modals register here so Escape only closes the top-most one.
const modalStack: symbol[] = [];

export function ModalShell({
  onClose,
  children,
  labelledBy,
  ariaLabel,
  className = '',
  initialFocusRef,
}: {
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
  ariaLabel?: string;
  className?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const initialFocusRefHolder = useRef(initialFocusRef);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useBodyScrollLock(true);

  useEffect(() => {
    const id = Symbol('modal');
    modalStack.push(id);
    const previouslyFocused = document.activeElement as HTMLElement | null;

    if (initialFocusRefHolder.current?.current) {
      initialFocusRefHolder.current.current.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== id) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.offsetParent !== null || element === document.activeElement);

        if (focusable.length === 0) {
          event.preventDefault();
          panelRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const index = modalStack.indexOf(id);
      if (index >= 0) modalStack.splice(index, 1);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`modal-panel ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalHeader({
  title,
  subtitle,
  onClose,
  titleId,
  icon,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  titleId: string;
  icon?: ReactNode;
}) {
  return (
    <header className="modal-header">
      <div className="modal-header-main">
        {icon ? <div className="modal-header-icon">{icon}</div> : null}
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
      </div>
      <button type="button" className="btn btn-ghost btn-icon modal-close" onClick={onClose} aria-label="Close dialog">
        <X size={18} aria-hidden="true" />
      </button>
    </header>
  );
}
