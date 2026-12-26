import { Menu, Plus, Search } from 'lucide-react';
import type { View } from '../types';
import { VIEW_META } from '../lib/constants';

interface TopbarProps {
  view: View;
  onOpenSidebar: () => void;
  onOpenPalette: () => void;
  onNewTask: () => void;
}

export function Topbar({ view, onOpenSidebar, onOpenPalette, onNewTask }: TopbarProps) {
  const meta = VIEW_META[view];
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="btn btn-ghost btn-icon topbar-menu" onClick={onOpenSidebar} aria-label="Open navigation">
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="topbar-heading">
          <div className="topbar-title-row">
            <h1>{meta.title}</h1>
            <span className="topbar-env">prod</span>
          </div>
          <p>{meta.subtitle}</p>
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" className="search-trigger" onClick={onOpenPalette} aria-label="Search tasks and projects">
          <Search size={16} aria-hidden="true" />
          <span className="search-trigger-text">Search tasks, projects, actions…</span>
          <kbd>{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" className="btn btn-primary topbar-new" onClick={onNewTask}>
          <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
          <span className="btn-label">New task</span>
        </button>
      </div>
    </header>
  );
}
