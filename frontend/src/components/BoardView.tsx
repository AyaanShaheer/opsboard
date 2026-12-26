import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  Columns3,
  Flag,
  FolderKanban,
  Inbox,
  Plus,
  Rows3,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  BoardFilters,
  Member,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
} from '../types';
import {
  DEFAULT_FILTERS,
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_BY_ID,
  STATUS_COLUMNS,
} from '../lib/constants';
import { filterTasks, getDueInfo } from '../lib/format';
import { TaskCard } from './TaskCard';
import { Avatar, EmptyState, PriorityBadge, ProjectTag, StatusPill } from './ui';

interface BoardViewProps {
  tasks: Task[];
  projects: Project[];
  members: Member[];
  filters: BoardFilters;
  onFiltersChange: (filters: BoardFilters) => void;
  onOpenTask: (taskId: string) => void;
  onNewTask: (status?: TaskStatus) => void;
  onMoveTask: (taskId: string, status: TaskStatus) => void;
}

type SortKey = 'title' | 'status' | 'priority' | 'assignee' | 'dueDate';
type SortDirection = 'asc' | 'desc';

const STATUS_RANK: Record<TaskStatus, number> = {
  backlog: 0,
  in_progress: 1,
  review: 2,
  done: 3,
};

function compareTasks(a: Task, b: Task, key: SortKey): number {
  switch (key) {
    case 'title':
      return a.title.localeCompare(b.title);
    case 'status':
      return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    case 'priority':
      return PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
    case 'assignee':
      return (a.assigneeName ?? 'zzzz').localeCompare(b.assigneeName ?? 'zzzz');
    case 'dueDate': {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    default:
      return 0;
  }
}

export function BoardView({
  tasks,
  projects,
  members,
  filters,
  onFiltersChange,
  onOpenTask,
  onNewTask,
  onMoveTask,
}: BoardViewProps) {
  const [layout, setLayout] = useState<'board' | 'list'>('board');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDirection }>({
    key: 'dueDate',
    dir: 'asc',
  });

  const { tasks: filtered, activeFilterCount } = useMemo(
    () => filterTasks(tasks, filters),
    [tasks, filters],
  );

  const sortedTasks = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      const comparison = compareTasks(a, b, sort.key);
      return sort.dir === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filtered, sort]);

  const updateFilter = <Key extends keyof BoardFilters>(key: Key, value: BoardFilters[Key]) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearFilters = () => onFiltersChange({ ...DEFAULT_FILTERS });

  const handleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' },
    );
  };

  const handleDragStart = (event: DragEvent<HTMLElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverStatus(null);
  };

  const handleDrop = (event: DragEvent<HTMLElement>, status: TaskStatus) => {
    event.preventDefault();
    const droppedTaskId = event.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverStatus(null);
    if (!droppedTaskId) return;
    const task = tasks.find((candidate) => candidate.id === droppedTaskId);
    if (task && task.status !== status) onMoveTask(task.id, status);
  };

  const sortIcon = (key: SortKey) => {
    if (sort.key !== key) return <ArrowUpDown size={13} aria-hidden="true" />;
    return sort.dir === 'asc' ? (
      <ArrowUp size={13} aria-hidden="true" />
    ) : (
      <ArrowDown size={13} aria-hidden="true" />
    );
  };

  return (
    <div className="view board-view">
      <div className="view-toolbar board-toolbar">
        <div className="toolbar-left">
          <div className="segmented" role="group" aria-label="Board layout">
            <button
              type="button"
              className={layout === 'board' ? 'is-active' : ''}
              aria-pressed={layout === 'board'}
              onClick={() => setLayout('board')}
            >
              <Columns3 size={15} aria-hidden="true" />
              Board
            </button>
            <button
              type="button"
              className={layout === 'list' ? 'is-active' : ''}
              aria-pressed={layout === 'list'}
              onClick={() => setLayout('list')}
            >
              <Rows3 size={15} aria-hidden="true" />
              List
            </button>
          </div>
          <span className="toolbar-count" aria-live="polite">
            {filtered.length} of {tasks.length} tasks
          </span>
        </div>

        <div className="toolbar-filters">
          <div className="filter-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={filters.search}
              onChange={(event) => updateFilter('search', event.target.value)}
              placeholder="Search this board…"
              aria-label="Search tasks"
            />
            {filters.search ? (
              <button
                type="button"
                className="filter-search-clear"
                onClick={() => updateFilter('search', '')}
                aria-label="Clear search"
              >
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="select-wrap">
            <FolderKanban size={15} className="select-icon" aria-hidden="true" />
            <select
              value={filters.projectId}
              onChange={(event) => updateFilter('projectId', event.target.value)}
              aria-label="Filter by project"
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="select-chevron" aria-hidden="true" />
          </div>

          <div className="select-wrap">
            <Users size={15} className="select-icon" aria-hidden="true" />
            <select
              value={filters.assigneeId}
              onChange={(event) => updateFilter('assigneeId', event.target.value)}
              aria-label="Filter by assignee"
            >
              <option value="">All assignees</option>
              <option value="unassigned">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="select-chevron" aria-hidden="true" />
          </div>

          <div className="select-wrap">
            <Flag size={15} className="select-icon" aria-hidden="true" />
            <select
              value={filters.priority}
              onChange={(event) =>
                updateFilter('priority', event.target.value as '' | TaskPriority)
              }
              aria-label="Filter by priority"
            >
              <option value="">All priorities</option>
              {PRIORITY_ORDER.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_META[priority].label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="select-chevron" aria-hidden="true" />
          </div>

          {activeFilterCount > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm clear-filters" onClick={clearFilters}>
              <X size={14} aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {layout === 'board' ? (
        <>
          <div className="kanban" aria-label="Kanban board">
            {STATUS_COLUMNS.map((column) => {
              const columnTasks = filtered.filter((task) => task.status === column.id);
              const isOver = dragOverStatus === column.id && draggedTaskId !== null;
              return (
                <section
                  key={column.id}
                  className={`kanban-column ${isOver ? 'is-drag-over' : ''}`.trim()}
                  style={{ ['--column-color' as string]: column.color }}
                  aria-label={`${column.label} column`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    if (dragOverStatus !== column.id) setDragOverStatus(column.id);
                  }}
                  onDragLeave={(event) => {
                    const nextTarget = event.relatedTarget as Node | null;
                    if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
                      setDragOverStatus((current) => (current === column.id ? null : current));
                    }
                  }}
                  onDrop={(event) => handleDrop(event, column.id)}
                >
                  <header className="kanban-head">
                    <div className="kanban-head-title">
                      <span className="kanban-dot" aria-hidden="true" />
                      <h3>{column.label}</h3>
                      <span className="kanban-count">{columnTasks.length}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm kanban-add"
                      onClick={() => onNewTask(column.id)}
                      aria-label={`Add task to ${column.label}`}
                      title={`Add task to ${column.label}`}
                    >
                      <Plus size={16} aria-hidden="true" />
                    </button>
                  </header>
                  <p className="kanban-hint">{column.hint}</p>

                  <div className="kanban-cards">
                    {columnTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        isDragging={draggedTaskId === task.id}
                        onOpen={onOpenTask}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                      />
                    ))}
                    {columnTasks.length === 0 ? (
                      <div className="kanban-empty">
                        <Inbox size={20} aria-hidden="true" />
                        <span>
                          {activeFilterCount > 0
                            ? 'No tasks match the current filters.'
                            : 'Drop a task here or create a new one.'}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <button type="button" className="kanban-foot-add" onClick={() => onNewTask(column.id)}>
                    <Plus size={14} aria-hidden="true" />
                    Add task
                  </button>
                </section>
              );
            })}
          </div>
          <p className="board-hint">
            <span className="board-hint-dot" aria-hidden="true" />
            Tip: drag a card into another column to update its status instantly. Open a card to edit every field.
          </p>
        </>
      ) : (
        <div className="card task-table-card">
          {sortedTasks.length === 0 ? (
            <EmptyState
              icon={<Inbox size={24} aria-hidden="true" />}
              title="No tasks match"
              message="Try clearing a filter or create a new task for this view."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onNewTask()}>
                  <Plus size={15} aria-hidden="true" />
                  New task
                </button>
              }
            />
          ) : (
            <div className="task-table-wrap">
              <table className="task-table">
                <thead>
                  <tr>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => handleSort('title')}>
                        Task {sortIcon('title')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => handleSort('status')}>
                        Status {sortIcon('status')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => handleSort('priority')}>
                        Priority {sortIcon('priority')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => handleSort('assignee')}>
                        Assignee {sortIcon('assignee')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => handleSort('dueDate')}>
                        Due date {sortIcon('dueDate')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedTasks.map((task) => {
                    const due = getDueInfo(task.dueDate, task.status);
                    return (
                      <tr key={task.id} onClick={() => onOpenTask(task.id)}>
                        <td>
                          <div className="table-task-cell">
                            <span
                              className="table-priority-bar"
                              style={{ backgroundColor: PRIORITY_META[task.priority].color }}
                              aria-hidden="true"
                            />
                            <div className="table-task-copy">
                              <button
                                type="button"
                                className="table-task-title"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onOpenTask(task.id);
                                }}
                              >
                                {task.title}
                              </button>
                              <span className="table-task-meta">
                                <ProjectTag
                                  projectKey={task.projectKey}
                                  projectName={task.projectName}
                                  color={task.projectColor}
                                />
                                <span className="table-meta-sep" aria-hidden="true">
                                  ·
                                </span>
                                <span>{STATUS_BY_ID[task.status].hint}</span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <StatusPill status={task.status} />
                        </td>
                        <td>
                          <PriorityBadge priority={task.priority} compact />
                        </td>
                        <td>
                          {task.assigneeName && task.assigneeColor ? (
                            <span className="table-assignee">
                              <Avatar name={task.assigneeName} color={task.assigneeColor} size="xs" />
                              <span>{task.assigneeName}</span>
                            </span>
                          ) : (
                            <span className="table-unassigned">Unassigned</span>
                          )}
                        </td>
                        <td>
                          {task.dueDate ? (
                            <span className={`due-chip due-chip-${due.tone}`}>
                              <CalendarDays size={13} aria-hidden="true" />
                              {due.label}
                            </span>
                          ) : (
                            <span className="table-unassigned">No date</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
