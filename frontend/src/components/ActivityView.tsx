import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCheck,
  FolderKanban,
  Inbox,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { ActivityFilter, ActivityItem } from '../types';
import {
  activityMatchesFilter,
  formatRelativeTime,
  groupActivityByDay,
  pluralize,
  withAlpha,
} from '../lib/format';
import { ActivityRow } from './ActivityRow';
import { EmptyState, ProjectTag } from './ui';

interface ActivityViewProps {
  activity: ActivityItem[];
  taskIds: Set<string>;
  onOpenTask: (taskId: string) => void;
}

const FILTER_TABS: Array<{ id: ActivityFilter; label: string }> = [
  { id: 'all', label: 'All events' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'projects', label: 'Projects' },
  { id: 'comments', label: 'Comments' },
];

interface ProjectTally {
  name: string;
  key: string;
  color: string;
  count: number;
}

const PAGE_SIZE = 30;

export function ActivityView({ activity, taskIds, onOpenTask }: ActivityViewProps) {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Start each filter/search from the top of the feed.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filter, query]);

  const counts = useMemo<Record<ActivityFilter, number>>(
    () => ({
      all: activity.length,
      tasks: activity.filter((item) => activityMatchesFilter(item, 'tasks')).length,
      projects: activity.filter((item) => activityMatchesFilter(item, 'projects')).length,
      comments: activity.filter((item) => activityMatchesFilter(item, 'comments')).length,
    }),
    [activity],
  );

  const signals = useMemo(() => {
    const actors = new Map<string, number>();
    const projects = new Map<string, ProjectTally>();
    let shipped = 0;
    let reopened = 0;

    for (const item of activity) {
      actors.set(item.actor, (actors.get(item.actor) ?? 0) + 1);
      const project = projects.get(item.projectId ?? item.projectName);
      if (project) {
        project.count += 1;
      } else {
        projects.set(item.projectId ?? item.projectName, {
          name: item.projectName,
          key: item.projectKey,
          color: item.projectColor ?? '#64748b',
          count: 1,
        });
      }
      if (item.action === 'completed') shipped += 1;
      if (item.action === 'reopened') reopened += 1;
    }

    const topActor = [...actors.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
    const topProject = [...projects.values()].sort((a, b) => b.count - a.count)[0] ?? null;
    return { topActor, topProject, shipped, reopened };
  }, [activity]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return activity.filter((item) => {
      if (!activityMatchesFilter(item, filter)) return false;
      if (!needle) return true;
      const haystack = [
        item.actor,
        item.taskTitle ?? '',
        item.projectName,
        item.projectKey,
        item.detail ?? '',
        item.action.replace(/_/g, ' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [activity, filter, query]);

  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const groups = useMemo(() => groupActivityByDay(visible), [visible]);
  const remaining = Math.max(0, filtered.length - visible.length);
  const hasActiveFilters = filter !== 'all' || query.trim().length > 0;

  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  return (
    <div className="view activity-view">
      <div className="view-toolbar activity-toolbar">
        <div className="activity-tabs" role="tablist" aria-label="Filter activity by type">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`activity-tab ${filter === tab.id ? 'is-active' : ''}`.trim()}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
              <span className="activity-tab-count">{counts[tab.id]}</span>
            </button>
          ))}
        </div>

        <div className="filter-search activity-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search actors, tasks, projects…"
            aria-label="Search activity"
          />
          {query ? (
            <button
              type="button"
              className="filter-search-clear"
              onClick={() => setQuery('')}
              aria-label="Clear activity search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="activity-layout">
        <section className="card activity-timeline-card" aria-label="Activity timeline">
          <header className="card-head">
            <div>
              <h3>Timeline</h3>
              <p>
                {filtered.length === activity.length
                  ? `Every mutation across the workspace · last ${activity.length} events`
                  : `${filtered.length} of ${activity.length} events match`}
              </p>
            </div>
            {hasActiveFilters ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
                <X size={14} aria-hidden="true" />
                Clear filters
              </button>
            ) : (
              <span className="card-chip card-chip-live">
                <span className="live-blink" aria-hidden="true" />
                Live audit trail
              </span>
            )}
          </header>

          {groups.length === 0 ? (
            <EmptyState
              icon={<Inbox size={24} aria-hidden="true" />}
              title="No matching events"
              message="Nothing in the audit trail matches this filter. Try a different event type or clear the search."
              action={
                hasActiveFilters ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="activity-days">
              {groups.map((group) => (
                <section className="activity-day" key={group.key}>
                  <header className="activity-day-head">
                    <h4>{group.label}</h4>
                    <span className="activity-day-line" aria-hidden="true" />
                    <span className="activity-day-count">{pluralize(group.items.length, 'event')}</span>
                  </header>
                  <div className="activity-day-items">
                    {group.items.map((item) => (
                      <ActivityRow
                        key={item.id}
                        item={item}
                        canOpenTask={Boolean(item.taskId && taskIds.has(item.taskId))}
                        onOpenTask={onOpenTask}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {remaining > 0 ? (
            <div className="activity-more">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}
              >
                Show {Math.min(PAGE_SIZE, remaining)} more events
              </button>
              <span>
                {visible.length} of {filtered.length} shown
              </span>
            </div>
          ) : null}
        </section>

        <aside className="activity-side" aria-label="Activity signals">
          <section className="card activity-signal-card">
            <header className="card-head">
              <div>
                <h3>Feed signals</h3>
                <p>Patterns across the latest {activity.length} events</p>
              </div>
            </header>

            <ul className="feed-signal-list">
              <li className="feed-signal">
                <span
                  className="feed-signal-icon"
                  style={{
                    color: '#2dd4bf',
                    backgroundColor: withAlpha('#2dd4bf', 0.12),
                    borderColor: withAlpha('#2dd4bf', 0.24),
                  }}
                  aria-hidden="true"
                >
                  <Users size={16} />
                </span>
                <div className="feed-signal-copy">
                  <span>Most active teammate</span>
                  <strong>{signals.topActor ? signals.topActor[0] : 'No activity yet'}</strong>
                </div>
                {signals.topActor ? (
                  <span className="feed-signal-value">{pluralize(signals.topActor[1], 'event')}</span>
                ) : null}
              </li>

              <li className="feed-signal">
                <span
                  className="feed-signal-icon"
                  style={{
                    color: '#b8f24a',
                    backgroundColor: withAlpha('#b8f24a', 0.12),
                    borderColor: withAlpha('#b8f24a', 0.24),
                  }}
                  aria-hidden="true"
                >
                  <FolderKanban size={16} />
                </span>
                <div className="feed-signal-copy">
                  <span>Busiest project</span>
                  {signals.topProject ? (
                    <span className="feed-signal-project">
                      <ProjectTag
                        projectKey={signals.topProject.key}
                        projectName={signals.topProject.name}
                        color={signals.topProject.color}
                        showName
                      />
                    </span>
                  ) : (
                    <strong>No activity yet</strong>
                  )}
                </div>
                {signals.topProject ? (
                  <span className="feed-signal-value">{pluralize(signals.topProject.count, 'update')}</span>
                ) : null}
              </li>

              <li className="feed-signal">
                <span
                  className="feed-signal-icon"
                  style={{
                    color: '#60a5fa',
                    backgroundColor: withAlpha('#60a5fa', 0.12),
                    borderColor: withAlpha('#60a5fa', 0.24),
                  }}
                  aria-hidden="true"
                >
                  <CheckCheck size={16} />
                </span>
                <div className="feed-signal-copy">
                  <span>Shipped in this window</span>
                  <strong>{pluralize(signals.shipped, 'task')} completed</strong>
                </div>
                {signals.reopened > 0 ? (
                  <span className="feed-signal-value is-warn">{signals.reopened} reopened</span>
                ) : null}
              </li>
            </ul>

            <footer className="activity-signal-foot">
              <Activity size={14} aria-hidden="true" />
              <span>
                {activity[0]
                  ? `Last event ${formatRelativeTime(activity[0].createdAt)}`
                  : 'Events appear as soon as work changes'}
              </span>
            </footer>
          </section>

          <section className="card activity-about-card">
            <h3>How the audit trail works</h3>
            <p>
              Every create, update, move, comment and delete is committed in the same PostgreSQL
              transaction as the change itself, so the timeline can never drift from the board.
            </p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter('tasks')}>
              <CheckCheck size={14} aria-hidden="true" />
              Review task events
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
