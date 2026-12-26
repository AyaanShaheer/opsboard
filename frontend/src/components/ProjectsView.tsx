import type { CSSProperties } from 'react';
import { ArrowRight, Clock, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Project } from '../types';
import { formatRelativeTime, withAlpha } from '../lib/format';
import { EmptyState, ProgressBar } from './ui';

interface ProjectsViewProps {
  projects: Project[];
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => Promise<boolean>;
  onOpenProjectTasks: (projectId: string) => void;
}

export function ProjectsView({
  projects,
  onNewProject,
  onEditProject,
  onDeleteProject,
  onOpenProjectTasks,
}: ProjectsViewProps) {
  const activeProjects = projects.filter((project) => project.status === 'active');
  const totalTasks = projects.reduce((sum, project) => sum + project.taskCount, 0);
  const openTasks = projects.reduce((sum, project) => sum + project.openCount, 0);

  return (
    <div className="view projects-view">
      <div className="view-toolbar projects-toolbar">
        <div className="portfolio-summary">
          <div className="portfolio-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div>
            <strong>
              {activeProjects.length} active {activeProjects.length === 1 ? 'workspace' : 'workspaces'}
            </strong>
            <span>
              {openTasks} open {openTasks === 1 ? 'task' : 'tasks'} · {totalTasks} tracked in total
            </span>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNewProject}>
          <Plus size={17} aria-hidden="true" />
          New project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="card projects-empty-card">
          <EmptyState
            icon={<FolderPlus size={24} aria-hidden="true" />}
            title="No project workspaces yet"
            message="Create your first project to group tasks, track progress and give the team a shared home."
            action={
              <button type="button" className="btn btn-primary" onClick={onNewProject}>
                <Plus size={16} aria-hidden="true" />
                Create a project
              </button>
            }
          />
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const percent =
              project.taskCount > 0 ? Math.round((project.doneCount / project.taskCount) * 100) : 0;
            const archived = project.status === 'archived';
            const style = {
              '--project-color': project.color,
              '--project-soft': withAlpha(project.color, 0.12),
              '--project-border': withAlpha(project.color, 0.28),
            } as CSSProperties;

            return (
              <article
                key={project.id}
                className={`project-card ${archived ? 'is-archived' : ''}`.trim()}
                style={style}
              >
                <div className="project-card-accent" aria-hidden="true" />

                <header className="project-card-top">
                  <span className="project-card-icon" aria-hidden="true">
                    {project.key.slice(0, 2)}
                  </span>
                  <div className="project-card-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      onClick={() => onEditProject(project)}
                      aria-label={`Edit ${project.name}`}
                      title="Edit project"
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm project-delete-btn"
                      onClick={() => void onDeleteProject(project)}
                      aria-label={`Delete ${project.name}`}
                      title="Delete project"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </header>

                <div className="project-card-title">
                  <span className="project-key-chip">{project.key}</span>
                  {archived ? <span className="archived-pill">Archived</span> : null}
                  <h3>{project.name}</h3>
                </div>

                <p className="project-card-desc">
                  {project.description || 'No description yet. Add one so the team knows what this project is for.'}
                </p>

                <div className="project-progress">
                  <div className="project-progress-head">
                    <span>Delivery progress</span>
                    <strong>{percent}%</strong>
                  </div>
                  <ProgressBar value={percent} color={project.color} label={`${project.name} completion`} />
                  <div className="project-progress-meta">
                    <span>
                      <strong>{project.doneCount}</strong> done
                    </span>
                    <span>
                      <strong>{project.openCount}</strong> open
                    </span>
                    <span>
                      <strong>{project.taskCount}</strong> total
                    </span>
                  </div>
                </div>

                <footer className="project-card-foot">
                  <span className="project-updated">
                    <Clock size={13} aria-hidden="true" />
                    {project.lastActivityAt
                      ? `Updated ${formatRelativeTime(project.lastActivityAt)}`
                      : 'No task activity yet'}
                  </span>
                  <button
                    type="button"
                    className="link-btn project-open-btn"
                    onClick={() => onOpenProjectTasks(project.id)}
                  >
                    View board
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
