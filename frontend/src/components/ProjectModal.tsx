import { useCallback, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, FolderKanban, Plus } from 'lucide-react';
import type { Project, ProjectInput, ProjectPatch } from '../types';
import { ApiError, getErrorMessage } from '../lib/api';
import { PROJECT_COLOR_PALETTE } from '../lib/constants';
import { deriveProjectKey, sanitizeProjectKey } from '../lib/format';
import { ModalHeader, ModalShell } from './ui';

interface ProjectModalProps {
  mode: 'create' | 'edit';
  project?: Project | null;
  onClose: () => void;
  onCreate: (input: ProjectInput) => Promise<void>;
  onUpdate: (id: string, patch: ProjectPatch) => Promise<void>;
}

const PROJECT_FIELD_KEYS = new Set(['name', 'key', 'description', 'color']);

export function ProjectModal({
  mode,
  project = null,
  onClose,
  onCreate,
  onUpdate,
}: ProjectModalProps) {
  const isEdit = mode === 'edit' && Boolean(project);

  const [name, setName] = useState(project?.name ?? '');
  const [key, setKey] = useState(project?.key ?? '');
  const [keyTouched, setKeyTouched] = useState(isEdit);
  const [description, setDescription] = useState(project?.description ?? '');
  const [color, setColor] = useState(project?.color ?? PROJECT_COLOR_PALETTE[1]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const requestClose = useCallback(() => {
    if (!saving) onClose();
  }, [onClose, saving]);

  const clearFieldError = (field: string) => {
    setFieldErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleNameChange = (value: string) => {
    setName(value);
    clearFieldError('name');
    if (!keyTouched) setKey(deriveProjectKey(value));
  };

  const handleKeyChange = (value: string) => {
    setKey(sanitizeProjectKey(value));
    setKeyTouched(true);
    clearFieldError('key');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    const cleanKey = sanitizeProjectKey(key);
    if (trimmedName.length < 2) errors.name = 'Project name must be at least 2 characters.';
    if (cleanKey.length < 2) errors.key = 'Use a 2–6 character key (letters and numbers).';
    if (description.trim().length > 500) errors.description = 'Keep the description under 500 characters.';
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    const input: ProjectInput = {
      name: trimmedName,
      key: cleanKey,
      description: description.trim(),
      color,
    };

    setSaving(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (isEdit && project) await onUpdate(project.id, input);
      else await onCreate(input);
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        const nextFieldErrors: Record<string, string> = {};
        for (const detail of error.details ?? []) {
          if (PROJECT_FIELD_KEYS.has(detail.path)) nextFieldErrors[detail.path] = detail.message;
        }
        setFieldErrors(nextFieldErrors);
      }
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell onClose={requestClose} labelledBy="project-modal-title" className="project-modal">
      <ModalHeader
        titleId="project-modal-title"
        title={isEdit ? 'Edit project' : 'Create a project'}
        subtitle={
          isEdit
            ? 'Update how this workspace appears across boards, insights and activity.'
            : 'Group related work under a shared key, colour and delivery goal.'
        }
        onClose={requestClose}
        icon={<FolderKanban size={19} aria-hidden="true" />}
      />

      <div className="modal-body">
        {formError ? (
          <div className="form-banner is-error" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <form id="project-form" className="project-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="project-name">Project name</label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              placeholder="e.g. Developer Portal"
              maxLength={80}
              autoFocus
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? (
              <p className="field-error" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="project-key">
              Project key <span className="label-optional">2–6 letters or numbers</span>
            </label>
            <input
              id="project-key"
              type="text"
              className="mono-input"
              value={key}
              onChange={(event) => handleKeyChange(event.target.value)}
              placeholder="DEVP"
              maxLength={6}
              autoCapitalize="characters"
              aria-invalid={Boolean(fieldErrors.key)}
            />
            {fieldErrors.key ? (
              <p className="field-error" role="alert">
                {fieldErrors.key}
              </p>
            ) : (
              <p className="field-hint">Shown on task cards and activity entries. Keys must be unique.</p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="project-description">
              Description <span className="label-optional">optional</span>
            </label>
            <textarea
              id="project-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError('description');
              }}
              placeholder="What is this team shipping, and how will you know it worked?"
              rows={3}
              maxLength={500}
            />
            <p className="field-hint">{description.trim().length}/500 characters</p>
          </div>

          <fieldset className="color-fieldset">
            <legend>Accent colour</legend>
            <div className="color-swatches">
              {PROJECT_COLOR_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  className={`color-swatch ${color === swatch ? 'is-selected' : ''}`.trim()}
                  style={{ backgroundColor: swatch }}
                  onClick={() => setColor(swatch)}
                  aria-label={`Select colour ${swatch}`}
                  aria-pressed={color === swatch}
                >
                  {color === swatch ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : null}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="project-preview" aria-label="Project preview">
            <span className="project-preview-bar" style={{ backgroundColor: color }} aria-hidden="true" />
            <span className="project-preview-icon" style={{ backgroundColor: `${color}22`, color }} aria-hidden="true">
              {key ? key.slice(0, 2) : '··'}
            </span>
            <span className="project-preview-copy">
              <span className="project-preview-title">
                <strong>{name.trim() || 'Project name'}</strong>
                <span className="project-key-chip">{key || 'KEY'}</span>
              </span>
              <span className="project-preview-desc">
                {description.trim() || 'A short description will appear here on the project card.'}
              </span>
            </span>
          </div>
        </form>
      </div>

      <footer className="modal-footer">
        <div className="modal-footer-left" />
        <div className="modal-footer-right">
          <button type="button" className="btn btn-secondary" onClick={requestClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={saving}>
            {isEdit ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {saving ? 'Saving…' : isEdit ? 'Save project' : 'Create project'}
          </button>
        </div>
      </footer>
    </ModalShell>
  );
}
