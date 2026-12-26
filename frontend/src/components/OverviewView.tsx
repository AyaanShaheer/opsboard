import {
  ArrowRight,
  CalendarDays,
  CheckCheck,
  CircleAlert,
  Clock,
  FolderPlus,
  ListTodo,
  Target,
  Timer,
} from 'lucide-react';
import type { View } from '../types';
import type { WorkspaceData } from '../hooks/useWorkspace';
import { PRIORITY_META, STATUS_COLUMNS } from '../lib/constants';
import {
  formatFullDate,
  getDueInfo,
  getGreeting,
  sortTasksByUrgency,
  withAlpha,
} from '../lib/format';
import { ActivityRow } from './ActivityRow';
import { StatusDonut, TrendChart } from './Charts';
import { Avatar, EmptyState, PriorityBadge, ProgressBar, ProjectTag, StatusPill } from './ui';

interface OverviewViewProps {
  data: WorkspaceData;
  onNewProject: () => void;
  onOpenTask: (taskId: string) => void;
  onNavigate: (view: View) => void;
  onOpenProjectTasks: (projectId: string) => void;
}

export function OverviewView({
  data,
  onNewProject,
  onOpenTask,
  onNavigate,
  onOpenProjectTasks,
}: OverviewViewProps) {
  const { projects, tasks, activity, insights } = data;
  const { totals, trend, statusCounts, projectProgress, workload } = insights;
  const now = new Date();
  const greeting = getGreeting(now);
  const heroDate = formatFullDate(now);

  const focusTasks = sortTasksByUrgency(tasks.filter((task) => task.status !== 'done')).slice(0, 5);
  const taskIds = new Set(tasks.map((task) => task.id));
  const recentActivity = activity.slice(0, 6);
  const activeProjects = projects.filter((project) => project.status === 'active');
  const pulseProjects = projectProgress.slice(0, 4);
  const maxOpen = Math.max(1, ...workload.map((member) => member.open));

  return (
    <div className="view overview-view">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" aria-hidden="true" />
            {heroDate}
          </p>
          <h2>
            {greeting}, <span>Ops Lead.</span>
          </h2>
          <p className="hero-sub">
            Here&apos;s what&apos;s moving across {activeProjects.length} active projects today —{' '}
            <strong>{totals.open} open tasks</strong>, {totals.review} awaiting review and{' '}
            {totals.overdue} needing a nudge.
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn btn-secondary" onClick={onNewProject}>
            <FolderPlus size={17} aria-hidden="true" />
            New project
          </button>
        </div>
      </section>

      <section className="stats-grid" aria-label="Workspace summary">
        <article className="stat-card stat-card-blue">
          <div className="stat-card-top">
            <span className="stat-icon stat-icon-blue">
              <ListTodo size={19} aria-hidden="true" />
            </span>
            <span className="stat-label">Open tasks</span>
          </div>
          <div className="stat-value">{totals.open}</div>
          <p className="stat-foot">
            {totals.totalTasks} tracked across {totals.activeProjects} active projects
          </p>
        </article>

        <article className="stat-card stat-card-lime">
          <div className="stat-card-top">
            <span className="stat-icon stat-icon-lime">
              <Target size={19} aria-hidden="true" />
            </span>
            <span className="stat-label">Completion rate</span>
          </div>
          <div className="stat-value">{totals.completionRate}%</div>
          <ProgressBar value={totals.completionRate} thin label="Overall completion rate" />
          <p className="stat-foot">
            {totals.done} of {totals.totalTasks} tasks shipped
          </p>
        </article>

        <article className="stat-card stat-card-amber">
          <div className="stat-card-top">
            <span className="stat-icon stat-icon-amber">
              <Clock size={19} aria-hidden="true" />
            </span>
            <span className="stat-label">In review</span>
          </div>
          <div className="stat-value">{totals.review}</div>
          <p className="stat-foot">
            {totals.inProgress} in progress · {totals.backlog} in backlog
          </p>
        </article>

        <article className={`stat-card ${totals.overdue > 0 ? 'stat-card-red' : 'stat-card-teal'}`}>
          <div className="stat-card-top">
            <span className={`stat-icon ${totals.overdue > 0 ? 'stat-icon-red' : 'stat-icon-teal'}`}>
              <CircleAlert size={19} aria-hidden="true" />
            </span>
            <span className="stat-label">Overdue</span>
          </div>
          <div className="stat-value">{totals.overdue}</div>
          <p className="stat-foot">
            {totals.overdue > 0
              ? `${totals.dueToday} due today · ${totals.overdue === 1 ? '1 needs attention' : 'triage recommended'}`
              : `Nothing past due · ${totals.dueToday} due today`}
          </p>
        </article>
      </section>

      <section className="overview-grid">
        <article className="card trend-card span-8">
          <header className="card-head">
            <div>
              <h3>Delivery momentum</h3>
              <p>Tasks created vs completed over the last 7 days</p>
            </div>
            <span className="card-chip">Last 7 days</span>
          </header>
          <TrendChart data={trend} />
        </article>

        <article className="card donut-card span-4">
          <header className="card-head">
            <div>
              <h3>Task mix</h3>
              <p>Where work stands right now</p>
            </div>
          </header>
          <StatusDonut statusCounts={statusCounts} completionRate={totals.completionRate} />
          <footer className="donut-foot">
            <div>
              <span className="donut-foot-label">
                <Timer size={14} aria-hidden="true" />
                Avg cycle time
              </span>
              <strong>{totals.avgCycleDays.toFixed(1)} days</strong>
            </div>
            <div>
              <span className="donut-foot-label">
                <CheckCheck size={14} aria-hidden="true" />
                On-time delivery
              </span>
              <strong>{totals.onTimeRate === null ? '—' : `${totals.onTimeRate}%`}</strong>
            </div>
          </footer>
        </article>

        <article className="card queue-card span-7">
          <header className="card-head">
            <div>
              <h3>Priority queue</h3>
              <p>Overdue and due-soon work, ranked by urgency</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('board')}>
              Open board
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </header>

          {focusTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCheck size={22} aria-hidden="true" />}
              title="All clear"
              message="Every task is wrapped up. Create the next one when you're ready."
            />
          ) : (
            <div className="queue-list">
              {focusTasks.map((task) => {
                const due = getDueInfo(task.dueDate, task.status);
                const priority = PRIORITY_META[task.priority];
                return (
                  <button
                    key={task.id}
                    type="button"
                    className="queue-row"
                    onClick={() => onOpenTask(task.id)}
                    aria-label={`Open task ${task.title}`}
                  >
                    <span
                      className="queue-priority-bar"
                      style={{ backgroundColor: priority.color, boxShadow: `0 0 12px ${withAlpha(priority.color, 0.45)}` }}
                      aria-hidden="true"
                    />
                    <span className="queue-main">
                      <span className="queue-title">{task.title}</span>
                      <span className="queue-meta">
                        <ProjectTag
                          projectKey={task.projectKey}
                          projectName={task.projectName}
                          color={task.projectColor}
                        />
                        <PriorityBadge priority={task.priority} compact />
                        <StatusPill status={task.status} />
                      </span>
                    </span>
                    <span className="queue-side">
                      <span className={`due-chip due-chip-${due.tone}`}>
                        <CalendarDays size={13} aria-hidden="true" />
                        {due.label}
                      </span>
                      {task.assigneeName && task.assigneeColor ? (
                        <Avatar name={task.assigneeName} color={task.assigneeColor} size="sm" />
                      ) : (
                        <span className="avatar avatar-sm avatar-unassigned" title="Unassigned" aria-label="Unassigned">
                          —
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        <article className="card activity-card span-5">
          <header className="card-head">
            <div>
              <h3>Recent activity</h3>
              <p>Latest signals around the workspace</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('activity')}>
              View all
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </header>
          {recentActivity.length === 0 ? (
            <EmptyState
              icon={<Clock size={22} aria-hidden="true" />}
              title="No activity yet"
              message="Create or move a task and the audit trail will show up here."
            />
          ) : (
            <div className="activity-list activity-list-compact">
              {recentActivity.map((item) => (
                <ActivityRow
                  key={item.id}
                  item={item}
                  compact
                  canOpenTask={Boolean(item.taskId && taskIds.has(item.taskId))}
                  onOpenTask={onOpenTask}
                />
              ))}
            </div>
          )}
        </article>

        <article className="card pulse-card span-7">
          <header className="card-head">
            <div>
              <h3>Project pulse</h3>
              <p>Delivery progress across the portfolio</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('projects')}>
              All projects
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </header>
          {pulseProjects.length === 0 ? (
            <EmptyState
              icon={<FolderPlus size={22} aria-hidden="true" />}
              title="No projects yet"
              message="Create a project workspace to start grouping work."
            />
          ) : (
            <div className="pulse-list">
              {pulseProjects.map((project) => {
                const percent = project.total > 0 ? Math.round((project.done / project.total) * 100) : 0;
                return (
                  <button
                    key={project.id}
                    type="button"
                    className="pulse-row"
                    onClick={() => onOpenProjectTasks(project.id)}
                    aria-label={`Open ${project.name} tasks`}
                  >
                    <span className="pulse-identity">
                      <span
                        className="pulse-dot"
                        style={{ backgroundColor: project.color, boxShadow: `0 0 12px ${withAlpha(project.color, 0.35)}` }}
                        aria-hidden="true"
                      />
                      <span className="pulse-copy">
                        <strong>{project.name}</strong>
                        <span>
                          {project.key} · {project.done}/{project.total} tasks done
                          {project.overdue > 0 ? ` · ${project.overdue} overdue` : ''}
                        </span>
                      </span>
                    </span>
                    <span className="pulse-progress">
                      <ProgressBar value={percent} color={project.color} thin label={`${project.name} progress`} />
                    </span>
                    <span className="pulse-percent">{percent}%</span>
                    <ArrowRight size={16} className="pulse-arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </article>

        <article className="card workload-card span-5">
          <header className="card-head">
            <div>
              <h3>Team workload</h3>
              <p>Open tasks by assignee</p>
            </div>
            <span className="card-chip">{workload.length} people</span>
          </header>
          <div className="workload-list">
            {workload.map((member) => (
              <div className="workload-row" key={member.id}>
                <Avatar name={member.name} color={member.color} size="sm" />
                <div className="workload-main">
                  <strong>{member.name}</strong>
                  <span>
                    {member.role}
                    {member.overdue > 0 ? ` · ${member.overdue} overdue` : ''}
                  </span>
                </div>
                <div className="workload-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.max(6, Math.round((member.open / maxOpen) * 100))}%`,
                      backgroundColor: member.color,
                    }}
                  />
                </div>
                <div className="workload-count" title={`${member.open} open, ${member.highPriority} high priority`}>
                  <strong>{member.open}</strong>
                  <span>open</span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <p className="overview-footnote">
        <span className="footnote-status" aria-hidden="true" />
        {STATUS_COLUMNS.map((status, index) => (
          <span key={status.id}>
            {status.label}: {statusCounts.find((entry) => entry.status === status.id)?.count ?? 0}
            {index < STATUS_COLUMNS.length - 1 ? <span className="footnote-sep">·</span> : null}
          </span>
        ))}
      </p>
    </div>
  );
}
