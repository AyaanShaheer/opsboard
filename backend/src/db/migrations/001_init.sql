CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(80) NOT NULL,
  key varchar(8) NOT NULL UNIQUE,
  description varchar(500) NOT NULL DEFAULT '',
  color varchar(7) NOT NULL DEFAULT '#b8f24a',
  status varchar(16) NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT projects_name_not_blank CHECK (length(btrim(name)) >= 2),
  CONSTRAINT projects_key_format CHECK (key ~ '^[A-Z0-9]{2,6}$'),
  CONSTRAINT projects_color_format CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT projects_status_check CHECK (status IN ('active', 'archived'))
);

CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(60) NOT NULL UNIQUE,
  role varchar(60) NOT NULL DEFAULT '',
  color varchar(7) NOT NULL DEFAULT '#60a5fa',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT members_name_not_blank CHECK (length(btrim(name)) > 0),
  CONSTRAINT members_color_format CHECK (color ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  description text NOT NULL DEFAULT '',
  status varchar(20) NOT NULL DEFAULT 'backlog',
  priority varchar(10) NOT NULL DEFAULT 'medium',
  assignee_id uuid REFERENCES members(id) ON DELETE SET NULL,
  due_date date,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT tasks_title_not_blank CHECK (length(btrim(title)) > 0),
  CONSTRAINT tasks_status_check CHECK (status IN ('backlog', 'in_progress', 'review', 'done')),
  CONSTRAINT tasks_priority_check CHECK (priority IN ('low', 'medium', 'high', 'urgent'))
);

CREATE INDEX tasks_project_id_idx ON tasks (project_id);
CREATE INDEX tasks_assignee_id_idx ON tasks (assignee_id);
CREATE INDEX tasks_status_idx ON tasks (status);
CREATE INDEX tasks_due_date_idx ON tasks (due_date);
CREATE INDEX tasks_updated_at_idx ON tasks (updated_at DESC);

CREATE TABLE task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_name varchar(60) NOT NULL,
  author_role varchar(60) NOT NULL DEFAULT 'Team member',
  body varchar(1000) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_comments_body_not_blank CHECK (length(btrim(body)) > 0)
);

CREATE INDEX task_comments_task_id_idx ON task_comments (task_id, created_at);

CREATE TABLE activity_logs (
  id bigserial PRIMARY KEY,
  action varchar(32) NOT NULL,
  task_id uuid REFERENCES tasks(id) ON DELETE SET NULL,
  task_title varchar(160),
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  project_name varchar(80) NOT NULL,
  project_key varchar(8) NOT NULL,
  from_status varchar(20),
  to_status varchar(20),
  detail text,
  actor varchar(60) NOT NULL DEFAULT 'You',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_logs_action_check CHECK (
    action IN (
      'created', 'updated', 'moved', 'completed', 'reopened', 'deleted', 'commented',
      'project_created', 'project_updated', 'project_deleted'
    )
  )
);

CREATE INDEX activity_logs_created_at_idx ON activity_logs (created_at DESC, id DESC);
CREATE INDEX activity_logs_project_id_idx ON activity_logs (project_id);
CREATE INDEX activity_logs_task_id_idx ON activity_logs (task_id);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER projects_set_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER tasks_set_updated_at
BEFORE UPDATE ON tasks
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
