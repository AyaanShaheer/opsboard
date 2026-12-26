import { useRef } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import type { ConfirmOptions } from '../types';
import { ModalShell, Spinner } from './ui';

interface ConfirmDialogProps {
  options: ConfirmOptions | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ options, busy, onConfirm, onCancel }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  if (!options) return null;

  const danger = options.tone === 'danger';
  const titleId = 'confirm-dialog-title';
  const messageId = 'confirm-dialog-message';

  return (
    <ModalShell
      onClose={onCancel}
      labelledBy={titleId}
      className="confirm-modal"
      initialFocusRef={cancelRef}
    >
      <div className="confirm-body">
        <span className={`confirm-icon ${danger ? 'is-danger' : 'is-default'}`} aria-hidden="true">
          {danger ? <AlertTriangle size={22} /> : <HelpCircle size={22} />}
        </span>
        <div className="confirm-copy">
          <h2 id={titleId}>{options.title}</h2>
          <p id={messageId}>{options.message}</p>
        </div>
      </div>
      <footer className="confirm-actions">
        <button
          ref={cancelRef}
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={busy}
        >
          {options.cancelLabel ?? 'Cancel'}
        </button>
        <button
          type="button"
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? <Spinner label="Working" /> : null}
          {busy ? 'Working…' : (options.confirmLabel ?? 'Confirm')}
        </button>
      </footer>
    </ModalShell>
  );
}
