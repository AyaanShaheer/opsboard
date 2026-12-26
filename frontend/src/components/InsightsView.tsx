import {
  AlertTriangle,
  CheckCheck,
  Target,
  Timer,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Insights } from '../types';
import { PRIORITY_META, PRIORITY_ORDER } from '../lib/constants';
import { withAlpha } from '../lib/format';
import { TrendChart } from './Charts';
import { Avatar, ProgressBar } from './ui';

interface Signal {
  icon: LucideIcon;
  tone: 'red' | 'blue' | 'lime' | 'purple';
  title: string;
  body: string;
}

export function InsightsView({ insights }: { insights: Insights }) {
  const { totals, trend, priorityCounts, projectProgress, workload } = insights;

  const maxPriorityOpen = Math.max(1, ...priorityCounts.map((entry) => entry.open));
  const mostAtRisk = [...projectProgress]
    .filter((project) => project.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue)[0];
  const topLoad = workload[0];
  const maxOpen = Math.max(1, ...workload.map((member) => member.open));
  const activeProjects = projectProgress.filter((project) => project.status === 'active').length;

  const signals: Signal[] = [
    {
      icon: AlertTriangle,
      tone: totals.overdue > 0 ? 'red' : 'lime',
      title:
        totals.overdue > 0
          ? `${totals.overdue} ${totals.overdue === 1 ? 'task is' : 'tasks are'} past due`
          : 'Nothing is past due',
      body: mostAtRisk
        ? `${mostAtRisk.name} carries the highest risk with ${mostAtRisk.overdue} overdue ${
            mostAtRisk.overdue === 1 ? 'task' : 'tasks'
          }.`
        : 'Every open task is still inside its due date. Keep it that way.',
    },
    {
      icon: Timer,
      tone: 'blue',
      title: `${totals.avgCycleDays.toFixed(1)} day average cycle time`,
      body: 'Measured from task creation to completion across everything marked done.',
    },
    {
      icon: CheckCheck,
      tone: 'lime',
      title:
        totals.onTimeRate === null
          ? 'No due-dated completions yet'
          : `${totals.onTimeRate}% on-time delivery`,
      body:
        totals.doneWithDue > 0
          ? `${totals.doneOnTime} of ${totals.doneWithDue} due-dated tasks finished on or before their deadline.`
          : 'Add due dates to shipped work to start tracking delivery reliability.',
    },
    {
      icon: Users,
      tone: 'purple',
      title:
        topLoad && topLoad.open > 0
          ? `${topLoad.name} carries the highest open load`
          : 'Workload is balanced',
      body:
        topLoad && topLoad.open > 0
          ? `${topLoad.open} open tasks, including ${topLoad.highPriority} high-priority ${
              topLoad.highPriority === 1 ? 'item' : 'items'
            }.`
          : 'No open tasks are assigned to the team right now.',
    },
  ];

  return (
    <div className="view insights-view">
      <section className="metrics-grid" aria-label="Delivery metrics">
        <article className="metric-card metric-lime">
          <div className="metric-card-head">
            <span className="metric-icon">
              <Target size={18} aria-hidden="true" />
            </span>
            <span>Completion rate</span>
          </div>
          <strong className="metric-value">{totals.completionRate}%</strong>
          <ProgressBar value={totals.completionRate} thin label="Completion rate" />
          <p>
            {totals.done} of {totals.totalTasks} tasks shipped
          </p>
        </article>

        <article className="metric-card metric-blue">
          <div className="metric-card-head">
            <span className="metric-icon">
              <Timer size={18} aria-hidden="true" />
            </span>
            <span>Avg cycle time</span>
          </div>
          <strong className="metric-value">
            {totals.avgCycleDays.toFixed(1)} <small>days</small>
          </strong>
          <p>From creation to completion across {totals.done} done tasks</p>
        </article>

        <article className="metric-card metric-teal">
          <div className="metric-card-head">
            <span className="metric-icon">
              <CheckCheck size={18} aria-hidden="true" />
            </span>
            <span>On-time delivery</span>
          </div>
          <strong className="metric-value">
            {totals.onTimeRate === null ? '—' : `${totals.onTimeRate}%`}
          </strong>
          <p>
            {totals.doneOnTime} of {totals.doneWithDue} due-dated tasks met their deadline
          </p>
        </article>

        <article className={`metric-card ${totals.overdue > 0 ? 'metric-red' : 'metric-teal'}`}>
          <div className="metric-card-head">
            <span className="metric-icon">
              <AlertTriangle size={18} aria-hidden="true" />
            </span>
            <span>Overdue exposure</span>
          </div>
          <strong className="metric-value">{totals.overdue}</strong>
          <p>
            {totals.dueToday} due today · {workload.reduce((sum, member) => sum + member.overdue, 0)}{' '}
            assigned to owners
          </p>
        </article>
      </section>

      <section className="insights-grid">
        <article className="card trend-card span-8">
          <header className="card-head">
            <div>
              <h3>Throughput</h3>
              <p>Created vs completed work · last 7 days</p>
            </div>
            <span className="card-chip">7-day window</span>
          </header>
          <TrendChart data={trend} />
        </article>

        <article className="card priority-card span-4">
          <header className="card-head">
            <div>
              <h3>Priority mix</h3>
              <p>Open tasks by priority</p>
            </div>
          </header>
          <div className="priority-mix-list">
            {PRIORITY_ORDER.map((priority) => {
              const meta = PRIORITY_META[priority];
              const entry = priorityCounts.find((item) => item.priority === priority) ?? {
                priority,
                open: 0,
                total: 0,
              };
              const width = Math.round((entry.open / maxPriorityOpen) * 100);
              return (
                <div className="priority-mix-row" key={priority}>
                  <div className="priority-mix-head">
                    <span className="priority-mix-name">
                      <span
                        className="priority-mix-dot"
                        style={{ backgroundColor: meta.color, boxShadow: `0 0 10px ${withAlpha(meta.color, 0.45)}` }}
                        aria-hidden="true"
                      />
                      {meta.label}
                    </span>
                    <span className="priority-mix-count">
                      <strong>{entry.open}</strong> open
                      <span> / {entry.total} total</span>
                    </span>
                  </div>
                  <div className="priority-mix-track" aria-hidden="true">
                    <span
                      style={{
                        width: `${width}%`,
                        background: `linear-gradient(90deg, ${withAlpha(meta.color, 0.55)}, ${meta.color})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="priority-card-note">
            <span className="priority-note-dot" aria-hidden="true" />
            {totals.open} open tasks across all priorities
          </p>
        </article>

        <article className="card delivery-card span-7">
          <header className="card-head">
            <div>
              <h3>Project delivery</h3>
              <p>Completion and risk by workspace</p>
            </div>
            <span className="card-chip">{activeProjects} active</span>
          </header>

          {projectProgress.length === 0 ? (
            <p className="chart-empty">No projects to analyse yet.</p>
          ) : (
            <div className="delivery-table" role="table" aria-label="Project delivery">
              <div className="delivery-row delivery-row-head" role="row">
                <span role="columnheader">Project</span>
                <span role="columnheader">Progress</span>
                <span role="columnheader">Done</span>
                <span role="columnheader">Health</span>
              </div>
              {projectProgress.map((project) => {
                const percent = project.total > 0 ? Math.round((project.done / project.total) * 100) : 0;
                return (
                  <div className="delivery-row" role="row" key={project.id}>
                    <div className="delivery-project" role="cell">
                      <span
                        className="delivery-dot"
                        style={{ backgroundColor: project.color }}
                        aria-hidden="true"
                      />
                      <div>
                        <strong>{project.name}</strong>
                        <span>
                          {project.key} · {project.total} tasks
                        </span>
                      </div>
                    </div>
                    <div className="delivery-bar" role="cell">
                      <ProgressBar
                        value={percent}
                        color={project.color}
                        thin
                        label={`${project.name} completion`}
                      />
                    </div>
                    <div className="delivery-done" role="cell">
                      <strong>{percent}%</strong>
                      <span>
                        {project.done}/{project.total}
                      </span>
                    </div>
                    <div className="delivery-health" role="cell">
                      {project.overdue > 0 ? (
                        <span className="risk-pill">
                          <AlertTriangle size={12} aria-hidden="true" />
                          {project.overdue} overdue
                        </span>
                      ) : (
                        <span className="ok-pill">
                          <CheckCheck size={12} aria-hidden="true" />
                          On track
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="card signals-card span-5">
          <header className="card-head">
            <div>
              <h3>Signals</h3>
              <p>What the numbers are telling you</p>
            </div>
          </header>
          <ul className="signal-list">
            {signals.map((signal) => {
              const Icon = signal.icon;
              return (
                <li className="signal-item" key={signal.title}>
                  <span className={`signal-icon signal-icon-${signal.tone}`}>
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{signal.title}</strong>
                    <p>{signal.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="card capacity-card span-12">
          <header className="card-head">
            <div>
              <h3>Team capacity</h3>
              <p>Open, overdue, high-priority and completed work by assignee</p>
            </div>
            <span className="card-chip">{workload.length} people</span>
          </header>

          <div className="capacity-grid">
            {workload.map((member) => (
              <article className="capacity-person" key={member.id}>
                <div className="capacity-person-head">
                  <Avatar name={member.name} color={member.color} size="lg" />
                  <div className="capacity-person-copy">
                    <strong>{member.name}</strong>
                    <span>{member.role}</span>
                  </div>
                  <div className="capacity-open">
                    <strong>{member.open}</strong>
                    <span>open</span>
                  </div>
                </div>
                <ProgressBar
                  value={(member.open / maxOpen) * 100}
                  color={member.color}
                  thin
                  label={`${member.name} open workload`}
                />
                <div className="capacity-stats">
                  <div>
                    <strong>{member.highPriority}</strong>
                    <span>High priority</span>
                  </div>
                  <div className={member.overdue > 0 ? 'is-danger' : ''}>
                    <strong>{member.overdue}</strong>
                    <span>Overdue</span>
                  </div>
                  <div>
                    <strong>{member.done}</strong>
                    <span>Completed</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
