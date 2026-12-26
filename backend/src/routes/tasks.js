import { Router } from 'express';
import { withTransaction } from '../db/pool.js';
import { actorFromRequest, logActivity, truncate } from '../lib/activity.js';
import { HttpError, notFound } from '../lib/errors.js';
import {
  createCommentSchema,
  createTaskSchema,
  parseBody,
  parseUuidParam,
  taskPrioritySchema,
  taskStatusSchema,
  updateTaskSchema,
} from '../lib/validation.js';

export const STATUS_LABELS = {
  backlog: 'Backlog',
  in_progress: 'In Progress',
  review: 'In Review',
  done: 'Done',
};

export const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

const TASK_SELECT = `
  SELECT
    t.id,
    t.title,
    t.description,
    t.status,
    t.priority,
    t.due_date AS "dueDate",
    t.tags,
    t.position,
    t.project_id AS "projectId",
    p.name AS "projectName",
    p.key AS "projectKey",
    p.color AS "projectColor",
    t.assignee_id AS "assigneeId",
    m.name AS "assigneeName",
    m.role AS "assigneeRole",
    m.color AS "assigneeColor",
    t.created_at AS "createdAt",
    t.updated_at AS "updatedAt",
    t.completed_at AS "completedAt",
    (SELECT COUNT(*)::int FROM task_comments c WHERE c.task_id = t.id) AS "commentCount"
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  LEFT JOIN members m ON m.id = t.assignee_id
`;

async function getTask(db, id) {
  const { rows } = await db.query(`${TASK_SELECT} WHERE t.id = $1`, [id]);
  return rows[0] ?? null;
}

function validationError(path, message) {
  return new HttpError(400, 'VALIDATION_ERROR', message, [{ path, message }]);
}

function parseOptionalEnum(schema, value, label) {
  if (value === undefined || value === '') return null;
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw validationError(label, `Invalid ${label}`);
  return parsed.data;
}

async function resolveProject(db, projectId, path = 'projectId') {
  const { rows } = await db.query(
    'SELECT id, name, key, color FROM projects WHERE id = $1',
    [projectId],
  );
  if (!rows[0]) throw validationError(path, 'Selected project does not exist');
  return rows[0];
}

async function resolveAssignee(db, assigneeId) {
  if (assigneeId === null) return null;
  const { rows } = await db.query('SELECT id, name FROM members WHERE id = $1', [assigneeId]);
  if (!rows[0]) throw validationError('assigneeId', 'Selected assignee does not exist');
  return rows[0];
}

export function createTasksRouter(pool) {
  const router = Router();

  router.get('/tasks', async (req, res) => {
    const conditions = [];
    const values = [];

    const status = parseOptionalEnum(taskStatusSchema, req.query.status, 'status');
    const priority = parseOptionalEnum(taskPrioritySchema, req.query.priority, 'priority');
    const projectId =
      req.query.projectId && req.query.projectId !== 'all'
        ? parseUuidParam(String(req.query.projectId), 'projectId')
        : null;

    let assigneeId = null;
    let unassigned = false;
    if (req.query.assigneeId === 'unassigned') unassigned = true;
    else if (req.query.assigneeId && req.query.assigneeId !== 'all') {
      assigneeId = parseUuidParam(String(req.query.assigneeId), 'assigneeId');
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';

    if (status) {
      values.push(status);
      conditions.push(`t.status = $${values.length}`);
    }
    if (priority) {
      values.push(priority);
      conditions.push(`t.priority = $${values.length}`);
    }
    if (projectId) {
      values.push(projectId);
      conditions.push(`t.project_id = $${values.length}`);
    }
    if (unassigned) {
      conditions.push('t.assignee_id IS NULL');
    } else if (assigneeId) {
      values.push(assigneeId);
      conditions.push(`t.assignee_id = $${values.length}`);
    }
    if (q) {
      values.push(`%${q}%`);
      const placeholder = `$${values.length}`;
      conditions.push(`(
        t.title ILIKE ${placeholder}
        OR t.description ILIKE ${placeholder}
        OR p.name ILIKE ${placeholder}
        OR p.key ILIKE ${placeholder}
        OR array_to_string(t.tags, ' ') ILIKE ${placeholder}
        OR COALESCE(m.name, '') ILIKE ${placeholder}
      )`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `${TASK_SELECT} ${where} ORDER BY t.position ASC, t.created_at DESC LIMIT 500`,
      values,
    );

    res.json({ tasks: rows });
  });

  router.get('/tasks/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'task id');
    const task = await getTask(pool, id);
    if (!task) throw notFound('Task');
    res.json({ task });
  });

  router.post('/tasks', async (req, res) => {
    const body = parseBody(createTaskSchema, req.body);
    const actor = actorFromRequest(req);

    const task = await withTransaction(pool, async (client) => {
      const project = await resolveProject(client, body.projectId);
      await resolveAssignee(client, body.assigneeId ?? null);

      const positionResult = await client.query(
        'SELECT COALESCE(MAX(position), -1)::int + 1 AS next FROM tasks',
      );
      const status = body.status ?? 'backlog';
      const priority = body.priority ?? 'medium';
      const completedAt = status === 'done' ? new Date() : null;

      const inserted = await client.query(
        `INSERT INTO tasks (
           project_id, title, description, status, priority, assignee_id,
           due_date, tags, position, completed_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          body.projectId,
          body.title,
          body.description ?? '',
          status,
          priority,
          body.assigneeId ?? null,
          body.dueDate ?? null,
          body.tags ?? [],
          positionResult.rows[0].next,
          completedAt,
        ],
      );

      await logActivity(client, {
        action: 'created',
        taskId: inserted.rows[0].id,
        taskTitle: body.title,
        project,
        toStatus: status,
        detail: `Added to ${STATUS_LABELS[status]}`,
        actor,
      });

      return getTask(client, inserted.rows[0].id);
    });

    res.status(201).json({ task });
  });

  router.patch('/tasks/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'task id');
    const body = parseBody(updateTaskSchema, req.body);
    const actor = actorFromRequest(req);

    const task = await withTransaction(pool, async (client) => {
      const existingResult = await client.query(
        `SELECT
           t.*,
           p.name AS project_name,
           p.key AS project_key,
           p.color AS project_color,
           m.name AS assignee_name
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         LEFT JOIN members m ON m.id = t.assignee_id
         WHERE t.id = $1
         FOR UPDATE OF t`,
        [id],
      );
      const existing = existingResult.rows[0];
      if (!existing) throw notFound('Task');

      const values = [];
      const sets = [];
      const details = [];
      const addSet = (column, value) => {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };

      let nextProject = {
        id: existing.project_id,
        name: existing.project_name,
        key: existing.project_key,
        color: existing.project_color,
      };
      if (body.projectId !== undefined && body.projectId !== existing.project_id) {
        nextProject = await resolveProject(client, body.projectId);
      }

      let nextAssigneeName = existing.assignee_name ?? null;
      if (body.assigneeId !== undefined && body.assigneeId !== existing.assignee_id) {
        const assignee = await resolveAssignee(client, body.assigneeId);
        nextAssigneeName = assignee?.name ?? null;
      }

      let nextTitle = existing.title;
      if (body.title !== undefined && body.title !== existing.title) {
        addSet('title', body.title);
        details.push('title');
        nextTitle = body.title;
      }

      if (body.description !== undefined && body.description !== existing.description) {
        addSet('description', body.description);
        details.push('description');
      }

      if (body.projectId !== undefined && body.projectId !== existing.project_id) {
        addSet('project_id', body.projectId);
        details.push(`project ${existing.project_key} → ${nextProject.key}`);
      }

      if (body.priority !== undefined && body.priority !== existing.priority) {
        addSet('priority', body.priority);
        details.push(`priority ${PRIORITY_LABELS[existing.priority]} → ${PRIORITY_LABELS[body.priority]}`);
      }

      if (body.assigneeId !== undefined && body.assigneeId !== existing.assignee_id) {
        addSet('assignee_id', body.assigneeId);
        details.push(`assignee ${existing.assignee_name ?? 'Unassigned'} → ${nextAssigneeName ?? 'Unassigned'}`);
      }

      if (body.dueDate !== undefined && body.dueDate !== (existing.due_date ?? null)) {
        addSet('due_date', body.dueDate);
        details.push(body.dueDate ? `due date → ${body.dueDate}` : 'due date cleared');
      }

      if (
        body.tags !== undefined &&
        JSON.stringify(body.tags) !== JSON.stringify(existing.tags ?? [])
      ) {
        addSet('tags', body.tags);
        details.push('tags');
      }

      const statusChanged = body.status !== undefined && body.status !== existing.status;
      const nextStatus = statusChanged ? body.status : existing.status;
      if (statusChanged) {
        addSet('status', nextStatus);
        if (nextStatus === 'done') addSet('completed_at', new Date());
        else if (existing.status === 'done') addSet('completed_at', null);
      }

      if (sets.length === 0) {
        return getTask(client, id);
      }

      values.push(id);
      await client.query(
        `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${values.length}`,
        values,
      );

      let action = 'updated';
      let detail = truncate(details.join(', '), 240) || 'Task updated';
      let fromStatus = null;
      let toStatus = null;

      if (statusChanged) {
        fromStatus = existing.status;
        toStatus = nextStatus;
        detail = `${STATUS_LABELS[existing.status]} → ${STATUS_LABELS[nextStatus]}`;
        if (nextStatus === 'done') action = 'completed';
        else if (existing.status === 'done') action = 'reopened';
        else action = 'moved';
      }

      await logActivity(client, {
        action,
        taskId: id,
        taskTitle: nextTitle,
        project: nextProject,
        fromStatus,
        toStatus,
        detail,
        actor,
      });

      return getTask(client, id);
    });

    res.json({ task });
  });

  router.delete('/tasks/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'task id');
    const actor = actorFromRequest(req);

    await withTransaction(pool, async (client) => {
      const existingResult = await client.query(
        `SELECT t.id, t.title, p.id AS project_id, p.name AS project_name, p.key AS project_key
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         WHERE t.id = $1
         FOR UPDATE OF t`,
        [id],
      );
      const existing = existingResult.rows[0];
      if (!existing) throw notFound('Task');

      await client.query('DELETE FROM tasks WHERE id = $1', [id]);
      await logActivity(client, {
        action: 'deleted',
        taskTitle: existing.title,
        project: {
          id: existing.project_id,
          name: existing.project_name,
          key: existing.project_key,
        },
        detail: 'Task removed from board',
        actor,
      });
    });

    res.status(204).end();
  });

  router.get('/tasks/:id/comments', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'task id');
    const exists = await pool.query('SELECT 1 FROM tasks WHERE id = $1', [id]);
    if (exists.rowCount === 0) throw notFound('Task');

    const { rows } = await pool.query(
      `SELECT
         id,
         task_id AS "taskId",
         author_name AS "authorName",
         author_role AS "authorRole",
         body,
         created_at AS "createdAt"
       FROM task_comments
       WHERE task_id = $1
       ORDER BY created_at ASC, id ASC`,
      [id],
    );

    res.json({ comments: rows });
  });

  router.post('/tasks/:id/comments', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'task id');
    const body = parseBody(createCommentSchema, req.body);
    const actor = actorFromRequest(req);
    const actorRole = (req.get('x-actor-role') || (actor === 'You' ? 'Workspace Admin' : 'Team member'))
      .trim()
      .slice(0, 60) || 'Team member';

    const comment = await withTransaction(pool, async (client) => {
      const taskResult = await client.query(
        `SELECT t.id, t.title, p.id AS project_id, p.name AS project_name, p.key AS project_key
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         WHERE t.id = $1
         FOR UPDATE OF t`,
        [id],
      );
      const task = taskResult.rows[0];
      if (!task) throw notFound('Task');

      const inserted = await client.query(
        `INSERT INTO task_comments (task_id, author_name, author_role, body)
         VALUES ($1, $2, $3, $4)
         RETURNING id, task_id AS "taskId", author_name AS "authorName",
                   author_role AS "authorRole", body, created_at AS "createdAt"`,
        [id, actor, actorRole, body.body],
      );

      await client.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [id]);
      await logActivity(client, {
        action: 'commented',
        taskId: id,
        taskTitle: task.title,
        project: {
          id: task.project_id,
          name: task.project_name,
          key: task.project_key,
        },
        detail: truncate(body.body, 160),
        actor,
      });

      return inserted.rows[0];
    });

    res.status(201).json({ comment });
  });

  return router;
}
