import { Router } from 'express';
import { logActivity, actorFromRequest, truncate } from '../lib/activity.js';
import { HttpError, notFound } from '../lib/errors.js';
import {
  createProjectSchema,
  parseBody,
  parseUuidParam,
  updateProjectSchema,
} from '../lib/validation.js';
import { withTransaction } from '../db/pool.js';

const PROJECT_SELECT = `
  SELECT
    p.id,
    p.name,
    p.key,
    p.description,
    p.color,
    p.status,
    p.created_at AS "createdAt",
    p.updated_at AS "updatedAt",
    COUNT(t.id)::int AS "taskCount",
    COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS "doneCount",
    COUNT(t.id) FILTER (WHERE t.status <> 'done')::int AS "openCount",
    MAX(t.updated_at) AS "lastActivityAt"
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id
`;

async function getProject(db, id) {
  const { rows } = await db.query(
    `${PROJECT_SELECT} WHERE p.id = $1 GROUP BY p.id`,
    [id],
  );
  return rows[0] ?? null;
}

async function listProjects(db) {
  const { rows } = await db.query(
    `${PROJECT_SELECT}
     GROUP BY p.id
     ORDER BY (p.status = 'active') DESC, p.created_at ASC`,
  );
  return rows;
}

const PROJECT_FIELD_COLUMNS = {
  name: 'name',
  key: 'key',
  description: 'description',
  color: 'color',
  status: 'status',
};

export function createProjectsRouter(pool) {
  const router = Router();

  router.get('/projects', async (req, res) => {
    res.json({ projects: await listProjects(pool) });
  });

  router.get('/projects/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'project id');
    const project = await getProject(pool, id);
    if (!project) throw notFound('Project');
    res.json({ project });
  });

  router.post('/projects', async (req, res) => {
    const body = parseBody(createProjectSchema, req.body);
    const actor = actorFromRequest(req);

    const project = await withTransaction(pool, async (client) => {
      const duplicate = await client.query('SELECT 1 FROM projects WHERE key = $1', [body.key]);
      if (duplicate.rowCount > 0) {
        throw new HttpError(409, 'CONFLICT', `A project with key ${body.key} already exists`);
      }

      const inserted = await client.query(
        `INSERT INTO projects (name, key, description, color, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [body.name, body.key, body.description ?? '', body.color ?? '#b8f24a', body.status ?? 'active'],
      );

      const created = await getProject(client, inserted.rows[0].id);
      await logActivity(client, {
        action: 'project_created',
        project: created,
        detail: 'Project workspace created',
        actor,
      });
      return created;
    });

    res.status(201).json({ project });
  });

  router.patch('/projects/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'project id');
    const body = parseBody(updateProjectSchema, req.body);
    const actor = actorFromRequest(req);

    const project = await withTransaction(pool, async (client) => {
      const existingResult = await client.query('SELECT * FROM projects WHERE id = $1 FOR UPDATE', [id]);
      const existing = existingResult.rows[0];
      if (!existing) throw notFound('Project');

      if (body.key !== undefined && body.key !== existing.key) {
        const duplicate = await client.query('SELECT 1 FROM projects WHERE key = $1 AND id <> $2', [
          body.key,
          id,
        ]);
        if (duplicate.rowCount > 0) {
          throw new HttpError(409, 'CONFLICT', `A project with key ${body.key} already exists`);
        }
      }

      const sets = [];
      const values = [];
      const changes = [];

      for (const [field, column] of Object.entries(PROJECT_FIELD_COLUMNS)) {
        if (body[field] === undefined) continue;
        const previous = existing[column];
        const next = body[field];
        if (previous === next) continue;

        values.push(next);
        sets.push(`${column} = $${values.length}`);
        if (field === 'key') changes.push(`key ${previous} → ${next}`);
        else if (field === 'name') changes.push('name');
        else if (field === 'description') changes.push('description');
        else if (field === 'color') changes.push('color');
        else if (field === 'status') changes.push(`status ${previous} → ${next}`);
      }

      if (sets.length === 0) {
        return getProject(client, id);
      }

      values.push(id);
      await client.query(`UPDATE projects SET ${sets.join(', ')} WHERE id = $${values.length}`, values);
      const updated = await getProject(client, id);

      await logActivity(client, {
        action: 'project_updated',
        project: updated,
        detail: truncate(`Updated ${changes.join(', ')}`, 160),
        actor,
      });

      return updated;
    });

    res.json({ project });
  });

  router.delete('/projects/:id', async (req, res) => {
    const id = parseUuidParam(req.params.id, 'project id');
    const actor = actorFromRequest(req);

    await withTransaction(pool, async (client) => {
      const existingResult = await client.query('SELECT * FROM projects WHERE id = $1 FOR UPDATE', [id]);
      const existing = existingResult.rows[0];
      if (!existing) throw notFound('Project');

      const countResult = await client.query(
        'SELECT COUNT(*)::int AS count FROM tasks WHERE project_id = $1',
        [id],
      );
      const taskCount = countResult.rows[0].count;

      // Log first so the snapshot survives the project/task cascade.
      await logActivity(client, {
        action: 'project_deleted',
        project: existing,
        detail: `Deleted project and ${taskCount} task${taskCount === 1 ? '' : 's'}`,
        actor,
      });

      await client.query('DELETE FROM projects WHERE id = $1', [id]);
    });

    res.status(204).end();
  });

  return router;
}
