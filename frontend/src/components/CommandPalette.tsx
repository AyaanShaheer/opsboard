import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity as ActivityIcon,
  ChartColumn,
  CornerDownLeft,
  FolderKanban,
  FolderPlus,
  LayoutDashboard,
  ListTodo,
  Plus,
  RotateCw,
  Search,
  SquareKanban,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Member, Project, Task, View } from '../types';
import { PRIORITY_META, STATUS_BY_ID, VIEW_META } from '../lib/constants';
import { escapeRegExp, pluralize, sortTasksByUrgency } from '../lib/format';
import { useBodyScrollLock } from './ui';

interface CommandPaletteProps {
  open: boolean;
  tasks: Task[];
  projects: Project[];
  members: Member[];
  onClose: () => void;
  onOpenTask: (taskId: string) => void;
  onOpenProjectTasks: (projectId: string) => void;
  onFilterByMember: (memberId: string) => void;
  onNavigate: (view: View) => void;
  onNewTask: () => void;
  onNewProject: () => void;
  onRefresh: () => void;
}

interface PaletteItem {
  key: string;
  title: string;
  subtitle?: string;
  hint?: string;
  icon: LucideIcon;
  color: string;
  run: () => void;
}

interface PaletteSection {
  label: string;
  items: PaletteItem[];
}

const VIEW_ICON: Record<View, LucideIcon> = {
  overview: LayoutDashboard,
  board: SquareKanban,
  projects: FolderKanban,
  insights: ChartColumn,
  activity: ActivityIcon,
};

const VIEW_COLOR: Record<View, string> = {
  overview: '#b8f24a',
  board: '#60a5fa',
  projects: '#2dd4bf',
  insights: '#c084fc',
  activity: '#fbbf24',
};

const VIEW_ORDER: View[] = ['overview', 'board', 'projects', 'insights', 'activity'];

const MAX_TASKS = 6;

function matchesQuery(needle: string, ...fields: Array<string | null | undefined>): boolean {
  if (!needle) return true;
  return fields.join(' ').toLowerCase().includes(needle);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const matcher = new RegExp(`(${escapeRegExp(needle)})`, 'ig');
  const chunks = text.split(matcher);
  return (
    <>
      {chunks.map((chunk, index) =>
        chunk.toLowerCase() === needle.toLowerCase() ? (
          <mark className="palette-match" key={`${index}-${chunk}`}>
            {chunk}
          </mark>
        ) : (
          <span key={`${index}-${chunk}`}>{chunk}</span>
        ),
      )}
    </>
  );
}

export function CommandPalette({
  open,
  tasks,
  projects,
  members,
  onClose,
  onOpenTask,
  onOpenProjectTasks,
  onFilterByMember,
  onNavigate,
  onNewTask,
  onNewProject,
  onRefresh,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useBodyScrollLock(open);

  // Reset the query whenever the palette opens and restore focus afterwards.
  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.focus();

    const onDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onDocumentKeyDown, true);

    return () => {
      document.removeEventListener('keydown', onDocumentKeyDown, true);
      const previous = previousFocusRef.current;
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  const needle = query.trim().toLowerCase();

  const sections = useMemo<PaletteSection[]>(() => {
    const next: PaletteSection[] = [];

    const actions: PaletteItem[] = [
      {
        key: 'action-new-task',
        title: 'New task',
        subtitle: 'Capture work on the board',
        hint: 'N',
        icon: Plus,
        color: '#b8f24a',
        run: onNewTask,
      },
      {
        key: 'action-new-project',
        title: 'New project',
        subtitle: 'Create a workspace for related work',
        icon: FolderPlus,
        color: '#2dd4bf',
        run: onNewProject,
      },
      {
        key: 'action-refresh',
        title: 'Refresh workspace',
        subtitle: 'Re-fetch tasks, projects, insights and telemetry',
        icon: RotateCw,
        color: '#94a3b8',
        run: onRefresh,
      },
    ].filter((item) =>
      matchesQuery(needle, item.title, item.subtitle, item.key.replace('action-', '').replace(/-/g, ' ')),
    ) as PaletteItem[];

    if (actions.length > 0) next.push({ label: 'Actions', items: actions });

    const views: PaletteItem[] = VIEW_ORDER.filter(
      (view) =>
        matchesQuery(needle, VIEW_META[view].title, VIEW_META[view].subtitle, 'go to view navigation') ||
        matchesQuery(needle, view.replace('_', ' ')),
    ).map((view) => {
      const Icon = VIEW_ICON[view];
      return {
        key: `view-${view}`,
        title: VIEW_META[view].title,
        subtitle: VIEW_META[view].subtitle,
        icon: Icon,
        color: VIEW_COLOR[view],
        run: () => onNavigate(view),
      };
    });
    if (views.length > 0 && needle) next.push({ label: 'Jump to', items: views });

    const orderedTasks = sortTasksByUrgency(tasks);
    const taskPool = needle ? orderedTasks : orderedTasks.filter((task) => task.status !== 'done');
    const taskItems: PaletteItem[] = taskPool
      .filter((task) =>
        matchesQuery(
          needle,
          task.title,
          task.projectKey,
          task.projectName,
          task.assigneeName ?? 'unassigned',
          task.tags.join(' '),
          task.status,
          STATUS_BY_ID[task.status].label,
        ),
      )
      .slice(0, MAX_TASKS)
      .map((task) => ({
        key: `task-${task.id}`,
        title: task.title,
        subtitle: `${task.projectKey} · ${STATUS_BY_ID[task.status].label} · ${PRIORITY_META[task.priority].label}`,
        icon: ListTodo,
        color: STATUS_BY_ID[task.status].color,
        run: () => onOpenTask(task.id),
      }));
    if (taskItems.length > 0) {
      next.push({ label: needle ? 'Tasks' : 'Priority tasks', items: taskItems });
    }

    if (needle) {
      const projectItems: PaletteItem[] = projects
        .filter((project) =>
          matchesQuery(needle, project.name, project.key, project.description, project.status),
        )
        .slice(0, 4)
        .map((project) => ({
          key: `project-${project.id}`,
          title: project.name,
          subtitle: `${project.key} · ${project.doneCount}/${project.taskCount} done${
            project.status === 'archived' ? ' · archived' : ''
          }`,
          icon: FolderKanban,
          color: project.color,
          run: () => onOpenProjectTasks(project.id),
        }));
      if (projectItems.length > 0) next.push({ label: 'Projects', items: projectItems });

      const memberItems: PaletteItem[] = members
        .filter((member) => matchesQuery(needle, member.name, member.role))
        .slice(0, 4)
        .map((member) => {
          const openCount = tasks.filter(
            (task) => task.assigneeId === member.id && task.status !== 'done',
          ).length;
          return {
            key: `member-${member.id}`,
            title: member.name,
            subtitle: `${member.role} · ${pluralize(openCount, 'open task')}`,
            hint: 'Filter board',
            icon: Users,
            color: member.color,
            run: () => onFilterByMember(member.id),
          };
        });
      if (memberItems.length > 0) next.push({ label: 'Members', items: memberItems });
    }

    return next;
  }, [
    needle,
    onFilterByMember,
    onNavigate,
    onNewProject,
    onNewTask,
    onOpenProjectTasks,
    onOpenTask,
    onRefresh,
    projects,
    members,
    tasks,
  ]);

  const flatItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);

  // Keep the highlight valid as the result set shrinks or grows.
  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(flatItems.length - 1, 0)));
  }, [flatItems.length]);

  useEffect(() => {
    if (!open) return;
    const element = listRef.current?.querySelector<HTMLElement>(`[data-palette-index="${activeIndex}"]`);
    element?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, flatItems.length]);

  if (!open) return null;

  const selectItem = (item: PaletteItem) => {
    onClose();
    item.run();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((current) => (current + 1) % flatItems.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((current) => (current - 1 + flatItems.length) % flatItems.length);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const item = flatItems[activeIndex];
      if (item) selectItem(item);
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
    }
  };

  let runningIndex = -1;
  const activeItem = flatItems[activeIndex];

  return createPortal(
    <div
      className="palette-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="palette-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="palette-search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            className="palette-input"
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search tasks, projects, people or jump to a view…"
            aria-label="Search commands, tasks, projects and people"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? `palette-option-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="palette-esc">Esc</kbd>
        </div>

        <div className="palette-results" id="palette-results" role="listbox" ref={listRef}>
          {sections.length === 0 ? (
            <div className="palette-empty">
              <span className="palette-empty-icon" aria-hidden="true">
                <Search size={20} />
              </span>
              <strong>No matches for “{query.trim()}”</strong>
              <span>Try a task title, a project key like ATLAS, a teammate’s name or “board”.</span>
            </div>
          ) : (
            sections.map((section) => (
              <div className="palette-group" key={section.label} role="group" aria-label={section.label}>
                <p className="palette-group-label">{section.label}</p>
                {section.items.map((item) => {
                  runningIndex += 1;
                  const index = runningIndex;
                  const itemActive = index === activeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      id={`palette-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={itemActive}
                      data-palette-index={index}
                      className={`palette-item ${itemActive ? 'is-active' : ''}`.trim()}
                      onMouseMove={() => {
                        if (activeIndex !== index) setActiveIndex(index);
                      }}
                      onClick={() => selectItem(item)}
                      tabIndex={-1}
                    >
                      <span
                        className="palette-item-icon"
                        style={{ color: item.color, backgroundColor: `${item.color}1f` }}
                        aria-hidden="true"
                      >
                        <Icon size={16} />
                      </span>
                      <span className="palette-item-copy">
                        <span className="palette-item-title">
                          <Highlight text={item.title} query={query} />
                        </span>
                        {item.subtitle ? (
                          <span className="palette-item-subtitle">
                            <Highlight text={item.subtitle} query={query} />
                          </span>
                        ) : null}
                      </span>
                      {item.hint ? <span className="palette-item-hint">{item.hint}</span> : null}
                      <CornerDownLeft
                        size={14}
                        className="palette-item-enter"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <footer className="palette-footer">
          <span className="palette-footer-hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            navigate
          </span>
          <span className="palette-footer-hint">
            <kbd>↵</kbd>
            open
          </span>
          <span className="palette-footer-hint">
            <kbd>esc</kbd>
            close
          </span>
          <span className="palette-footer-brand">
            OpsBoard <span aria-hidden="true">·</span> Command
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
