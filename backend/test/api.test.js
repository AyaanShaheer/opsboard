import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, test } from 'node:test';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  test('OpsBoard API integration tests', { skip: 'Set TEST_DATABASE_URL to a disposable PostgreSQL database' }, () => {});
} else {
  await runIntegrationTests(testDatabaseUrl);
}

async function runIntegrationTests(databaseUrl) {
  process.env.NODE_ENV = 'test';
  const pino = (await import('pino')).default;
  const pg = (await import('pg')).default;
  const { runMigrations, resetAndSeed, seedIfEmpty } = await import('../src/db/migrate.js');
  const { createApp } = await import('../src/app.js');
  const { config } = await import('../src/config.js');

  const logger = pino({ level: 'silent' });
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 6,
    connectionTimeoutMillis: 5000,
    application_name: 'opsboard-api-test',
  });

  let server;
  let baseUrl = '';

  const api = async (method, path, { body, headers = {}, rawBody } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body !== undefined || rawBody !== undefined ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    return { status: response.status, headers: response.headers, body: json, text };
  };

  const dateOffset = (days) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };

  const firstProject = async () => (await api('GET', '/api/projects')).body.projects[0];
  const firstMember = async () => (await api('GET', '/api/members')).body.members[0];

  before(async () => {
    await runMigrations(pool, logger);
    await resetAndSeed(pool, logger);
    const app = createApp({
      pool,
      logger,
      config: { ...config, env: 'test', autoMigrate: false, autoSeed: false },
    });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  });

  beforeEach(async () => {
    await resetAndSeed(pool, logger);
  });

  describe('platform endpoints', () => {
    it('reports liveness, readiness and pod metadata', async () => {
      const health = await api('GET', '/api/health', { headers: { 'x-request-id': 'req-health-1' } });
      assert.equal(health.status, 200);
      assert.equal(health.body.status, 'ok');
      assert.equal(health.body.service, 'opsboard-api');
      assert.equal(health.headers.get('x-request-id'), 'req-health-1');
      assert.equal(health.headers.get('x-powered-by'), null);
      assert.equal(health.headers.get('x-content-type-options'), 'nosniff');

      const ready = await api('GET', '/api/ready');
      assert.equal(ready.status, 200);
      assert.deepEqual(ready.body, { status: 'ready', checks: { database: 'up' } });

      const meta = await api('GET', '/api/meta');
      assert.equal(meta.status, 200);
      assert.equal(meta.body.service, 'opsboard-api');
      assert.equal(meta.body.version, config.appVersion);
      assert.equal(meta.body.environment, 'test');
      assert.equal(meta.body.dbOk, true);
      assert.equal(typeof meta.body.podName, 'string');
      assert.ok(meta.body.podName.length > 0);
      assert.equal(typeof meta.body.dbLatencyMs, 'number');
      assert.equal(typeof meta.body.uptimeSeconds, 'number');
    });

    it('returns a consistent 404 envelope for unknown API routes', async () => {
      const response = await api('GET', '/api/does-not-exist');
      assert.equal(response.status, 404);
      assert.equal(response.body.error.code, 'NOT_FOUND');
      assert.match(response.body.error.message, /Route GET \/api\/does-not-exist not found/);
      assert.ok(response.body.error.requestId);
    });

    it('rejects malformed JSON with a useful 400', async () => {
      const response = await api('POST', '/api/tasks', { rawBody: '{"title": "oops"' });
      assert.equal(response.status, 400);
      assert.equal(response.body.error.code, 'INVALID_JSON');
    });

    it('runs migrations and seeding idempotently', async () => {
      const applied = await runMigrations(pool, logger);
      assert.equal(applied, 0);
      const seeded = await seedIfEmpty(pool, logger);
      assert.equal(seeded, false);
      const projects = await api('GET', '/api/projects');
      assert.equal(projects.body.projects.length, 4);
    });
  });

  describe('seeded workspace', () => {
    it('contains a rich, internally consistent demo dataset', async () => {
      const [projects, members, tasks, activity] = await Promise.all([
        api('GET', '/api/projects'),
        api('GET', '/api/members'),
        api('GET', '/api/tasks'),
        api('GET', '/api/activity?limit=10'),
      ]);

      assert.equal(projects.body.projects.length, 4);
      assert.equal(members.body.members.length, 6);
      assert.equal(tasks.body.tasks.length, 30);
      assert.equal(activity.body.activity.length, 10);
      assert.ok(activity.body.activity[0].createdAt);
      assert.ok(projects.body.projects.every((project) => project.taskCount > 0));
      assert.equal(
        projects.body.projects.reduce((sum, project) => sum + project.taskCount, 0),
        30,
      );
    });

    it('computes insight totals, delivery trend and workload', async () => {
      const response = await api('GET', '/api/insights');
      assert.equal(response.status, 200);
      const { totals, statusCounts, priorityCounts, projectProgress, workload, trend } =
        response.body;

      assert.equal(totals.totalTasks, 30);
      assert.equal(totals.done, 10);
      assert.equal(totals.open, 20);
      assert.equal(totals.inProgress, 7);
      assert.equal(totals.review, 5);
      assert.equal(totals.backlog, 8);
      assert.equal(totals.overdue, 4);
      assert.equal(totals.dueToday, 1);
      assert.equal(totals.completionRate, 33);
      assert.equal(totals.onTimeRate, 90);
      assert.equal(totals.activeProjects, 4);
      assert.ok(totals.avgCycleDays > 0);

      assert.deepEqual(
        statusCounts.map((entry) => [entry.status, entry.count]),
        [
          ['backlog', 8],
          ['in_progress', 7],
          ['review', 5],
          ['done', 10],
        ],
      );
      assert.equal(priorityCounts.length, 4);
      assert.equal(priorityCounts.reduce((sum, entry) => sum + entry.total, 0), 30);
      assert.equal(projectProgress.length, 4);
      assert.equal(projectProgress.reduce((sum, entry) => sum + entry.total, 0), 30);
      assert.equal(workload.length, 6);
      assert.ok(workload.every((member) => member.open >= 0));

      assert.equal(trend.length, 7);
      assert.ok(trend.every((day) => /^\d{4}-\d{2}-\d{2}$/.test(day.date)));
      assert.equal(trend.reduce((sum, day) => sum + day.completed, 0), 10);
      assert.ok(trend.reduce((sum, day) => sum + day.created, 0) >= 25);
    });
  });

  describe('task CRUD and workflow', () => {
    it('filters tasks by status, priority, project, assignee and free text', async () => {
      const projects = (await api('GET', '/api/projects')).body.projects;
      const atlas = projects.find((project) => project.key === 'ATLAS');
      const members = (await api('GET', '/api/members')).body.members;
      const maya = members.find((member) => member.name === 'Maya Chen');

      const urgent = await api('GET', '/api/tasks?status=in_progress&priority=urgent');
      assert.equal(urgent.status, 200);
      assert.ok(urgent.body.tasks.length >= 2);
      assert.ok(
        urgent.body.tasks.every((task) => task.status === 'in_progress' && task.priority === 'urgent'),
      );

      const byProject = await api('GET', `/api/tasks?projectId=${atlas.id}`);
      assert.equal(byProject.body.tasks.length, 8);
      assert.ok(byProject.body.tasks.every((task) => task.projectKey === 'ATLAS'));

      const byAssignee = await api('GET', `/api/tasks?assigneeId=${maya.id}`);
      assert.ok(byAssignee.body.tasks.every((task) => task.assigneeName === 'Maya Chen'));

      const search = await api('GET', '/api/tasks?q=checkout');
      assert.ok(search.body.tasks.length >= 2);
      assert.ok(
        search.body.tasks.every((task) =>
          `${task.title} ${task.description} ${task.tags.join(' ')}`.toLowerCase().includes('checkout'),
        ),
      );

      const invalid = await api('GET', '/api/tasks?status=blocked');
      assert.equal(invalid.status, 400);
      assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
    });

    it('creates a task with defaults, normalized tags and an activity entry', async () => {
      const project = await firstProject();
      const response = await api('POST', '/api/tasks', {
        body: {
          title: '  Add OpenTelemetry traces to checkout  ',
          description: 'Instrument the checkout saga and export OTLP spans to Grafana Tempo.',
          projectId: project.id,
          dueDate: dateOffset(4),
          tags: ['observability', 'OpenTelemetry', 'observability'],
        },
      });

      assert.equal(response.status, 201);
      const task = response.body.task;
      assert.equal(task.title, 'Add OpenTelemetry traces to checkout');
      assert.equal(task.status, 'backlog');
      assert.equal(task.priority, 'medium');
      assert.equal(task.assigneeId, null);
      assert.equal(task.assigneeName, null);
      assert.deepEqual(task.tags, ['observability', 'OpenTelemetry']);
      assert.equal(task.dueDate, dateOffset(4));
      assert.equal(task.commentCount, 0);

      const activity = await api('GET', '/api/activity?limit=1');
      assert.equal(activity.body.activity[0].action, 'created');
      assert.equal(activity.body.activity[0].taskId, task.id);
      assert.equal(activity.body.activity[0].actor, 'You');

      const list = await api('GET', '/api/tasks');
      assert.equal(list.body.tasks.length, 31);
    });

    it('validates task input and returns field-level details', async () => {
      const project = await firstProject();
      const missingTitle = await api('POST', '/api/tasks', {
        body: { projectId: project.id },
      });
      assert.equal(missingTitle.status, 400);
      assert.equal(missingTitle.body.error.code, 'VALIDATION_ERROR');
      assert.ok(missingTitle.body.error.details.some((detail) => detail.path === 'title'));

      const badDate = await api('POST', '/api/tasks', {
        body: { title: 'Impossible deadline', projectId: project.id, dueDate: '2026-02-31' },
      });
      assert.equal(badDate.status, 400);
      assert.ok(badDate.body.error.details.some((detail) => detail.path === 'dueDate'));

      const badProject = await api('POST', '/api/tasks', {
        body: { title: 'Orphan task', projectId: '11111111-1111-4111-8111-111111111111' },
      });
      assert.equal(badProject.status, 400);
      assert.equal(badProject.body.error.details[0].path, 'projectId');

      const unknownField = await api('POST', '/api/tasks', {
        body: { title: 'Sneaky payload', projectId: project.id, admin: true },
      });
      assert.equal(unknownField.status, 400);

      const emptyPatch = await api('PATCH', '/api/tasks/44444444-4444-4444-8444-444444444444', {
        body: {},
      });
      assert.equal(emptyPatch.status, 400);
      assert.equal(emptyPatch.body.error.details[0].message, 'Provide at least one field to update');
    });

    it('moves a task through done and reopened while tracking completedAt and activity', async () => {
      const project = await firstProject();
      const member = await firstMember();
      const created = await api('POST', '/api/tasks', {
        body: {
          title: 'Wire canary deploy to checkout',
          projectId: project.id,
          priority: 'high',
          assigneeId: member.id,
          status: 'in_progress',
        },
      });
      const id = created.body.task.id;
      assert.equal(created.body.task.completedAt, null);

      const done = await api('PATCH', `/api/tasks/${id}`, {
        body: { status: 'done' },
        headers: { 'x-actor-name': 'Maya Chen' },
      });
      assert.equal(done.status, 200);
      assert.equal(done.body.task.status, 'done');
      assert.ok(done.body.task.completedAt);

      let activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'completed');
      assert.equal(activity.actor, 'Maya Chen');
      assert.equal(activity.fromStatus, 'in_progress');
      assert.equal(activity.toStatus, 'done');

      const edited = await api('PATCH', `/api/tasks/${id}`, {
        body: { priority: 'urgent', assigneeId: null, title: 'Wire canary deploy to checkout v2' },
      });
      assert.equal(edited.status, 200);
      assert.equal(edited.body.task.priority, 'urgent');
      assert.equal(edited.body.task.assigneeId, null);
      assert.equal(edited.body.task.status, 'done');
      assert.ok(edited.body.task.completedAt);
      activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'updated');
      assert.match(activity.detail, /priority High → Urgent/);
      assert.match(activity.detail, /assignee .* → Unassigned/);

      const reopened = await api('PATCH', `/api/tasks/${id}`, {
        body: { status: 'review' },
      });
      assert.equal(reopened.body.task.completedAt, null);
      activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'reopened');
      assert.equal(activity.toStatus, 'review');

      const unchanged = await api('PATCH', `/api/tasks/${id}`, {
        body: { status: 'review' },
      });
      assert.equal(unchanged.status, 200);
      const latest = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(latest.action, 'reopened');
    });

    it('deletes a task but keeps an audit trail', async () => {
      const project = await firstProject();
      const created = await api('POST', '/api/tasks', {
        body: { title: 'Temporary migration task', projectId: project.id, tags: ['cleanup'] },
      });
      const id = created.body.task.id;

      const removed = await api('DELETE', `/api/tasks/${id}`);
      assert.equal(removed.status, 204);
      assert.equal((await api('GET', `/api/tasks/${id}`)).status, 404);

      const activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'deleted');
      assert.equal(activity.taskTitle, 'Temporary migration task');
      assert.equal(activity.taskId, null);
      assert.equal(activity.projectKey, project.key);

      assert.equal((await api('DELETE', `/api/tasks/${id}`)).status, 404);
      assert.equal((await api('GET', '/api/tasks/not-a-uuid')).status, 400);
    });
  });

  describe('comments', () => {
    it('adds and lists comments on a task', async () => {
      const tasks = (await api('GET', '/api/tasks')).body.tasks;
      const task = tasks[0];

      const added = await api('POST', `/api/tasks/${task.id}/comments`, {
        body: { body: '  Staging looks healthy after the retry fix.  ' },
      });
      assert.equal(added.status, 201);
      assert.equal(added.body.comment.body, 'Staging looks healthy after the retry fix.');
      assert.equal(added.body.comment.authorName, 'You');
      assert.equal(added.body.comment.taskId, task.id);

      const list = await api('GET', `/api/tasks/${task.id}/comments`);
      assert.equal(list.status, 200);
      assert.equal(list.body.comments.length, task.commentCount + 1);
      assert.equal(list.body.comments.at(-1).body, 'Staging looks healthy after the retry fix.');

      const activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'commented');
      assert.equal(activity.taskId, task.id);

      const refreshed = (await api('GET', `/api/tasks/${task.id}`)).body.task;
      assert.equal(refreshed.commentCount, task.commentCount + 1);

      const empty = await api('POST', `/api/tasks/${task.id}/comments`, { body: { body: '   ' } });
      assert.equal(empty.status, 400);
    });

    it('returns 404 for comments on a missing task', async () => {
      const missing = '22222222-2222-4222-8222-222222222222';
      assert.equal((await api('GET', `/api/tasks/${missing}/comments`)).status, 404);
      assert.equal(
        (await api('POST', `/api/tasks/${missing}/comments`, { body: { body: 'Hello?' } })).status,
        404,
      );
    });
  });

  describe('project lifecycle', () => {
    it('creates, updates and deletes a project with audit entries', async () => {
      const created = await api('POST', '/api/projects', {
        body: {
          name: 'Developer Portal',
          key: 'devp',
          description: 'Golden-path service catalog and onboarding portal.',
          color: '#34d399',
        },
      });
      assert.equal(created.status, 201);
      const project = created.body.project;
      assert.equal(project.key, 'DEVP');
      assert.equal(project.taskCount, 0);
      assert.equal(project.status, 'active');

      let activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'project_created');
      assert.equal(activity.projectName, 'Developer Portal');

      const duplicate = await api('POST', '/api/projects', {
        body: { name: 'Duplicate Portal', key: 'DEVP' },
      });
      assert.equal(duplicate.status, 409);
      assert.equal(duplicate.body.error.code, 'CONFLICT');

      const updated = await api('PATCH', `/api/projects/${project.id}`, {
        body: { name: 'Internal Developer Portal', color: '#22d3ee' },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.project.name, 'Internal Developer Portal');
      assert.equal(updated.body.project.color, '#22d3ee');
      activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'project_updated');
      assert.match(activity.detail, /Updated name, color/);

      const task = await api('POST', '/api/tasks', {
        body: { title: 'Add service ownership metadata', projectId: project.id, status: 'done' },
      });
      assert.equal(task.status, 201);
      assert.ok(task.body.task.completedAt);

      const removed = await api('DELETE', `/api/projects/${project.id}`);
      assert.equal(removed.status, 204);
      assert.equal((await api('GET', `/api/projects/${project.id}`)).status, 404);
      assert.equal((await api('GET', `/api/tasks/${task.body.task.id}`)).status, 404);

      activity = (await api('GET', '/api/activity?limit=1')).body.activity[0];
      assert.equal(activity.action, 'project_deleted');
      assert.equal(activity.projectName, 'Internal Developer Portal');
      assert.equal(activity.projectKey, 'DEVP');
      assert.equal(activity.projectId, null);
      assert.match(activity.detail, /1 task$/);
    });

    it('rejects malformed project payloads', async () => {
      const badKey = await api('POST', '/api/projects', {
        body: { name: 'Bad Key', key: 'A' },
      });
      assert.equal(badKey.status, 400);

      const badColor = await api('POST', '/api/projects', {
        body: { name: 'Bad Color', key: 'GOOD', color: 'lime' },
      });
      assert.equal(badColor.status, 400);

      const badId = await api('PATCH', '/api/projects/nope', { body: { name: 'Nope' } });
      assert.equal(badId.status, 400);

      const missing = await api('DELETE', '/api/projects/33333333-3333-4333-8333-333333333333');
      assert.equal(missing.status, 404);
    });
  });
}
