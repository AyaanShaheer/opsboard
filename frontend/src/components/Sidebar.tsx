import {
  Activity,
  ChartColumn,
  FolderKanban,
  LayoutDashboard,
  ShieldCheck,
  SquareKanban,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Meta, View } from '../types';
import { formatUptime } from '../lib/format';
import { Avatar } from './ui';

const NAV_ICONS: Record<View, LucideIcon> = {
  overview: LayoutDashboard,
  board: SquareKanban,
  projects: FolderKanban,
  insights: ChartColumn,
  activity: Activity,
};

const NAV_COPY: Record<View, string> = {
  overview: 'Overview',
  board: 'Sprint Board',
  projects: 'Projects',
  insights: 'Insights',
  activity: 'Activity',
};

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  meta: Meta;
  openTasks: number;
  activeProjects: number;
  open: boolean;
  onClose: () => void;
}

function ClusterCard({ meta }: { meta: Meta }) {
  const healthy = meta.dbOk;
  return (
    <section className="cluster-card" aria-label="Live cluster telemetry">
      <div className="cluster-card-head">
        <span className="cluster-card-title">
          <span className={`pulse-dot ${healthy ? 'is-healthy' : 'is-danger'}`} aria-hidden="true" />
          Live cluster
        </span>
        <span className={`cluster-state ${healthy ? 'is-healthy' : 'is-danger'}`}>
          {healthy ? 'Connected' : 'DB degraded'}
        </span>
      </div>

      <dl className="cluster-metrics">
        <div className="cluster-metric cluster-metric-wide">
          <dt>Serving pod</dt>
          <dd className="mono cluster-pod" title={meta.podName}>
            {meta.podName}
          </dd>
        </div>
        <div className="cluster-metric">
          <dt>Release</dt>
          <dd className="mono">v{meta.version}</dd>
        </div>
        <div className="cluster-metric">
          <dt>DB ping</dt>
          <dd className={`mono ${healthy ? 'is-accent' : 'is-danger'}`}>
            {healthy && meta.dbLatencyMs !== null ? `${meta.dbLatencyMs.toFixed(1)} ms` : 'unreachable'}
          </dd>
        </div>
      </dl>

      <div className="cluster-card-foot">
        <span>
          {meta.environment} · up {formatUptime(meta.uptimeSeconds)}
        </span>
        <span className="cluster-live-label">
          <span className="live-blink" aria-hidden="true" />
          15s poll
        </span>
      </div>
    </section>
  );
}

export function Sidebar({
  view,
  onNavigate,
  meta,
  openTasks,
  activeProjects,
  open,
  onClose,
}: SidebarProps) {
  return (
    <>
      <button
        type="button"
        className={`sidebar-overlay ${open ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-label="Close navigation"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-top">
          <a
            className="brand"
            href="#overview"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('overview');
            }}
            aria-label="OpsBoard home"
          >
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span className="brand-copy">
              <strong>OpsBoard</strong>
              <span>Cloud &amp; DevOps command center</span>
            </span>
          </a>

          <button type="button" className="btn btn-ghost btn-icon sidebar-close" onClick={onClose} aria-label="Close menu">
            <X size={18} aria-hidden="true" />
          </button>

          <div className="workspace-card" title="Current workspace">
            <span className="workspace-badge" aria-hidden="true">
              AL
            </span>
            <span className="workspace-copy">
              <strong>Atlas Labs</strong>
              <span>Production workspace</span>
            </span>
            <span className="workspace-env">PROD</span>
          </div>

          <nav className="nav" aria-label="Workspace sections">
            <p className="nav-label">Workspace</p>
            {NAV_ITEMS.map((item) => {
              const Icon = NAV_ICONS[item.id];
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onNavigate(item.id);
                    onClose();
                  }}
                >
                  <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                  <span className="nav-item-label">{NAV_COPY[item.id]}</span>
                  {item.id === 'board' ? <span className="nav-badge">{openTasks}</span> : null}
                  {item.id === 'projects' ? <span className="nav-badge">{activeProjects}</span> : null}
                  {item.id === 'activity' ? (
                    <span className="nav-live" aria-label="Live feed">
                      <span className="live-blink" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <ClusterCard meta={meta} />
          <div className="sidebar-profile">
            <Avatar name="Ops Lead" color="#b8f24a" size="md" />
            <div className="sidebar-profile-copy">
              <strong>Ops Lead</strong>
              <span>Workspace admin</span>
            </div>
            <ShieldCheck size={17} className="sidebar-profile-shield" aria-hidden="true" />
          </div>
        </div>
      </aside>
    </>
  );
}

const NAV_ITEMS: Array<{ id: View }> = [
  { id: 'overview' },
  { id: 'board' },
  { id: 'projects' },
  { id: 'insights' },
  { id: 'activity' },
];
