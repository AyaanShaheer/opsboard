import { HttpError } from './errors.js';

/**
 * Creates an activity feed entry. `db` may be the pool or a transaction client.
 * Project fields are snapshots so the audit trail survives project/task deletion.
 */
export async function logActivity(
  db,
  {
    action,
    taskId = null,
    taskTitle = null,
    project = null,
    fromStatus = null,
    toStatus = null,
    detail = null,
    actor = 'You',
  },
) {
  await db.query(
    `INSERT INTO activity_logs
       (action, task_id, task_title, project_id, project_name, project_key, from_status, to_status, detail, actor)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      action,
      taskId,
      taskTitle,
      project?.id ?? null,
      project?.name ?? 'Unknown project',
      project?.key ?? 'N/A',
      fromStatus,
      toStatus,
      detail,
      actor,
    ],
  );
}

export function actorFromRequest(req) {
  const raw = req.get('x-actor-name');
  if (!raw) return 'You';
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return cleaned || 'You';
}

export function truncate(value, length = 160) {
  if (!value) return value;
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
