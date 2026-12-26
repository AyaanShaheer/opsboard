import { Router } from 'express';
import { parseLimit } from '../lib/validation.js';

const STATUS_ORDER = ['backlog', 'in_progress', 'review', 'done'];
const PRIORITY_ORDER = ['urgent', 'high', 'medium', 'low'];

export function createWorkspaceRouter(pool) {
  const router = Router();

  router.get('/members', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, name, role, color, created_at AS "createdAt"
       FROM members
       ORDER BY created_at ASC, name ASC`,
    );
    res.json({ members: rows });
  });

  router.get('/activity', async (req, res) => {
    const limit = parseLimit(req.query.limit, { fallback: 40, max: 100 });
    const { rows } = await pool.query(
      `SELECT
         a.id::text AS id,
         a.action,
         a.task_id AS "taskId",
         a.task_title AS "taskTitle",
         COALESCE(p.id, a.project_id) AS "projectId",
         COALESCE(p.name, a.project_name) AS "projectName",
         COALESCE(p.key, a.project_key) AS "projectKey",
         p.color AS "projectColor",
         a.from_status AS "fromStatus",
         a.to_status AS "toStatus",
         a.detail,
         a.actor,
         a.created_at AS "createdAt"
       FROM activity_logs a
       LEFT JOIN projects p ON p.id = a.project_id
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $1`,
      [limit],
    );
    res.json({ activity: rows });
  });

  router.get('/insights', async (req, res) => {
    const [totalsResult, priorityResult, projectsResult, workloadResult, trendResult] =
      await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS "totalTasks",
            COUNT(*) FILTER (WHERE status = 'done')::int AS "done",
            COUNT(*) FILTER (WHERE status = 'in_progress')::int AS "inProgress",
            COUNT(*) FILTER (WHERE status = 'review')::int AS "review",
            COUNT(*) FILTER (WHERE status = 'backlog')::int AS "backlog",
            COUNT(*) FILTER (WHERE status <> 'done' AND due_date < CURRENT_DATE)::int AS "overdue",
            COUNT(*) FILTER (WHERE status <> 'done' AND due_date = CURRENT_DATE)::int AS "dueToday",
            COUNT(*) FILTER (WHERE status = 'done' AND due_date IS NOT NULL)::int AS "doneWithDue",
            COUNT(*) FILTER (
              WHERE status = 'done'
                AND due_date IS NOT NULL
                AND completed_at IS NOT NULL
                AND completed_at::date <= due_date
            )::int AS "doneOnTime",
            ROUND((
              AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 86400.0)
              FILTER (WHERE status = 'done' AND completed_at IS NOT NULL)
            )::numeric, 1)::float AS "avgCycleDays",
            (SELECT COUNT(*)::int FROM projects WHERE status = 'active') AS "activeProjects"
          FROM tasks
        `),
        pool.query(`
          SELECT
            priority,
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status <> 'done')::int AS open
          FROM tasks
          GROUP BY priority
        `),
        pool.query(`
          SELECT
            p.id,
            p.name,
            p.key,
            p.color,
            p.status,
            COUNT(t.id)::int AS total,
            COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS done,
            COUNT(t.id) FILTER (WHERE t.status <> 'done' AND t.due_date < CURRENT_DATE)::int AS overdue
          FROM projects p
          LEFT JOIN tasks t ON t.project_id = p.id
          GROUP BY p.id
          ORDER BY
            (p.status = 'active') DESC,
            COUNT(t.id) FILTER (WHERE t.status <> 'done') DESC,
            p.name ASC
        `),
        pool.query(`
          SELECT
            m.id,
            m.name,
            m.role,
            m.color,
            COUNT(t.id) FILTER (WHERE t.status <> 'done')::int AS open,
            COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS done,
            COUNT(t.id) FILTER (
              WHERE t.status <> 'done' AND t.due_date < CURRENT_DATE
            )::int AS overdue,
            COUNT(t.id) FILTER (
              WHERE t.status <> 'done' AND t.priority IN ('high', 'urgent')
            )::int AS "highPriority"
          FROM members m
          LEFT JOIN tasks t ON t.assignee_id = m.id
          GROUP BY m.id
          ORDER BY open DESC, m.name ASC
        `),
        pool.query(`
          WITH days AS (
            SELECT generate_series(
              CURRENT_DATE - 6,
              CURRENT_DATE,
              INTERVAL '1 day'
            )::date AS day
          )
          SELECT
            to_char(d.day, 'YYYY-MM-DD') AS date,
            COUNT(t.id) FILTER (WHERE t.created_at::date = d.day)::int AS created,
            COUNT(t.id) FILTER (WHERE t.completed_at::date = d.day)::int AS completed
          FROM days d
          LEFT JOIN tasks t
            ON t.created_at::date = d.day
            OR t.completed_at::date = d.day
          GROUP BY d.day
          ORDER BY d.day ASC
        `),
      ]);

    const rawTotals = totalsResult.rows[0];
    const totalTasks = rawTotals.totalTasks;
    const done = rawTotals.done;
    const completionRate = totalTasks > 0 ? Math.round((done / totalTasks) * 100) : 0;
    const onTimeRate =
      rawTotals.doneWithDue > 0
        ? Math.round((rawTotals.doneOnTime / rawTotals.doneWithDue) * 100)
        : null;

    const totals = {
      ...rawTotals,
      open: totalTasks - done,
      completionRate,
      onTimeRate,
      avgCycleDays: rawTotals.avgCycleDays ?? 0,
    };

    const statusCounts = STATUS_ORDER.map((status) => ({
      status,
      count:
        status === 'done'
          ? rawTotals.done
          : status === 'in_progress'
            ? rawTotals.inProgress
            : rawTotals[status],
    }));

    const priorityMap = new Map(priorityResult.rows.map((row) => [row.priority, row]));
    const priorityCounts = PRIORITY_ORDER.map(
      (priority) => priorityMap.get(priority) ?? { priority, total: 0, open: 0 },
    );

    res.json({
      generatedAt: new Date().toISOString(),
      totals,
      statusCounts,
      priorityCounts,
      projectProgress: projectsResult.rows,
      workload: workloadResult.rows,
      trend: trendResult.rows,
    });
  });

  return router;
}
