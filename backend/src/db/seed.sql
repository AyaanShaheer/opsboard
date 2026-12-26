-- OpsBoard demo workspace seed.
-- Dates are relative to NOW() / CURRENT_DATE so the dashboard always feels alive.

INSERT INTO projects (name, key, description, color, status, created_at, updated_at) VALUES
  ('Atlas Commerce Platform', 'ATLAS', 'Headless storefront, checkout and order orchestration for the Atlas retail launch.', '#b8f24a', 'active', NOW() - INTERVAL '42 days', NOW() - INTERVAL '4 days'),
  ('Nova AI Assistant', 'NOVA', 'Streaming chat assistant with tool calling, evals and tenant-aware guardrails.', '#60a5fa', 'active', NOW() - INTERVAL '34 days', NOW() - INTERVAL '3 days'),
  ('Pulse Mobile App', 'PULSE', 'React Native companion app for alerts, approvals and on-call escalations.', '#f472b6', 'active', NOW() - INTERVAL '26 days', NOW() - INTERVAL '2 days'),
  ('Orbit Cloud Migration', 'ORBIT', 'Move the production estate to AWS EKS with GitOps, observability and cost guardrails.', '#fbbf24', 'active', NOW() - INTERVAL '19 days', NOW() - INTERVAL '1 day')
ON CONFLICT (key) DO NOTHING;

INSERT INTO members (name, role, color, created_at) VALUES
  ('Maya Chen', 'Platform Engineer', '#2dd4bf', NOW() - INTERVAL '42 days'),
  ('Arjun Rao', 'Backend Engineer', '#60a5fa', NOW() - INTERVAL '40 days'),
  ('Sara Khan', 'Frontend Engineer', '#f472b6', NOW() - INTERVAL '38 days'),
  ('Leo Martins', 'SRE / On-call', '#fbbf24', NOW() - INTERVAL '36 days'),
  ('Nina Patel', 'Product Designer', '#c084fc', NOW() - INTERVAL '34 days'),
  ('Tom Becker', 'QA Engineer', '#fb923c', NOW() - INTERVAL '32 days')
ON CONFLICT (name) DO NOTHING;

WITH seed_tasks (
  project_key, title, description, status, priority, assignee_name,
  due_in_days, tags, created_days_ago, completed_days_ago, position
) AS (
  VALUES
    -- Atlas Commerce Platform
    ('ATLAS', 'Ship checkout service with idempotent payment retries',
     'Extract checkout into its own service, add an idempotency key to every payment intent and verify duplicate webhook delivery against staging.',
     'in_progress', 'urgent', 'Maya Chen', 2, ARRAY['backend', 'payments'], 5.2, NULL::numeric, 0),
    ('ATLAS', 'Add Apple Pay and Google Pay to checkout',
     'Wallet buttons on the payment step with merchant validation, feature-flagged behind checkout.wallets.',
     'backlog', 'high', 'Arjun Rao', 9, ARRAY['payments', 'mobile'], 3.1, NULL, 1),
    ('ATLAS', 'Fix cart total mismatch on multi-currency orders',
     'Rounding drifts when a cart-level discount is applied after currency conversion. Move conversion to the final step and add regression tests.',
     'review', 'urgent', 'Arjun Rao', -1, ARRAY['bug', 'payments'], 4.3, NULL, 2),
    ('ATLAS', 'Design empty states for order tracking page',
     'Friendly empty and error states for new orders, delayed shipments and expired tracking links. Include mobile layouts.',
     'in_progress', 'medium', 'Nina Patel', 4, ARRAY['frontend', 'ux'], 2.2, NULL, 3),
    ('ATLAS', 'Write contract tests for inventory reservations',
     'Cover reserve, release and expiry flows with Pact-style consumer contracts so storefront and warehouse services can deploy independently.',
     'backlog', 'medium', 'Tom Becker', 7, ARRAY['testing', 'backend'], 0.55, NULL, 4),
    ('ATLAS', 'Reduce product listing LCP below 2.0s',
     'Preload hero fonts, serve AVIF product tiles and defer the recommendation carousel. Lighthouse mobile score moved from 61 to 93.',
     'done', 'high', 'Sara Khan', 1, ARRAY['frontend', 'performance'], 6.2, 1.0, 5),
    ('ATLAS', 'Add rate limiting to public catalog API',
     'Token-bucket limiter at the edge with 429 responses, Retry-After headers and a Grafana panel for throttled requests.',
     'done', 'medium', 'Maya Chen', -1, ARRAY['security', 'backend'], 7.1, 3.0, 6),
    ('ATLAS', 'Migrate order events to schema v2',
     'Dual-write order events during the rollout window, backfill the last 30 days and flip consumers to v2.',
     'done', 'high', 'Arjun Rao', 0, ARRAY['backend', 'events'], 5.3, 0.25, 7),

    -- Nova AI Assistant
    ('NOVA', 'Stream tool-call results into chat UI',
     'Render partial tool results as they arrive, with a compact status chip that resolves into the final answer.',
     'in_progress', 'high', 'Sara Khan', 3, ARRAY['frontend', 'streaming'], 4.1, NULL, 8),
    ('NOVA', 'Add tenant-aware prompt guardrails',
     'Enforce per-tenant system prompt fragments and block cross-tenant retrieval before the model call.',
     'review', 'high', 'Maya Chen', 1, ARRAY['ai', 'security'], 3.2, NULL, 9),
    ('NOVA', 'Build eval harness for support-ticket summaries',
     'Golden dataset with factuality, tone and brevity checks. Gate prompt changes on a 5% regression budget.',
     'backlog', 'medium', 'Arjun Rao', 8, ARRAY['ai', 'testing'], 2.3, NULL, 10),
    ('NOVA', 'Cut cold-start latency for embedding worker',
     'Workers spend 9 seconds warming the model before polling. Keep a min-ready pool and cache the tokenizer.',
     'backlog', 'urgent', 'Leo Martins', -2, ARRAY['infra', 'performance'], 4.4, NULL, 11),
    ('NOVA', 'Add feedback thumbs to assistant messages',
     'Lightweight thumbs up/down with an optional reason, wired to the eval warehouse.',
     'done', 'low', 'Nina Patel', 1, ARRAY['frontend', 'ux'], 5.1, 2.0, 12),
    ('NOVA', 'Rotate model provider API keys into Secrets Manager',
     'Moved the last two provider keys out of environment files and added a 30-day rotation schedule.',
     'done', 'urgent', 'Leo Martins', -5, ARRAY['security', 'secrets'], 6.4, 4.0, 13),
    ('NOVA', 'Fix token count drift in usage meter',
     'The meter was ignoring cached input tokens. Reconcile against provider usage records and backfill the affected invoices.',
     'review', 'medium', 'Arjun Rao', 2, ARRAY['bug', 'billing'], 3.3, NULL, 14),

    -- Pulse Mobile App
    ('PULSE', 'Add push notification deep links for incident alerts',
     'Tapping an incident push should open the incident timeline directly, including from a cold start.',
     'in_progress', 'high', 'Sara Khan', 5, ARRAY['mobile', 'notifications'], 2.1, NULL, 15),
    ('PULSE', 'Offline cache for on-call schedules',
     'Cache the next 14 days of rotations so responders can check who is on call without a network connection.',
     'backlog', 'medium', 'Tom Becker', 10, ARRAY['mobile', 'offline'], 1.1, NULL, 16),
    ('PULSE', 'Biometric unlock fails after token refresh',
     'Reproduced on Pixel 9 after a refresh-token rotation. The Keystore alias changes between debug and release builds.',
     'review', 'urgent', 'Sara Khan', -1, ARRAY['bug', 'auth'], 3.0, NULL, 17),
    ('PULSE', 'Prepare App Store screenshots and release notes',
     'Six framed screenshots per device size plus a concise release note focused on faster incident response.',
     'backlog', 'low', 'Nina Patel', 6, ARRAY['release', 'design'], 0.25, NULL, 18),
    ('PULSE', 'Set up Detox smoke suite in CI',
     'Critical-path smoke tests for login, incident acknowledge and escalation, running on every pull request.',
     'in_progress', 'medium', 'Tom Becker', 4, ARRAY['testing', 'mobile'], 2.2, NULL, 19),
    ('PULSE', 'Dark mode contrast pass on escalation cards',
     'Raised secondary text contrast to WCAG AA and replaced the faint divider colour.',
     'done', 'medium', 'Nina Patel', 0, ARRAY['design', 'accessibility'], 4.2, 1.0, 20),
    ('PULSE', 'Upgrade React Native to 0.82',
     'New architecture enabled, Android Gradle plugin updated and the two abandoned native modules replaced.',
     'done', 'high', 'Sara Khan', 0, ARRAY['mobile', 'upgrade'], 6.3, 5.0, 21),

    -- Orbit Cloud Migration
    ('ORBIT', 'Provision EKS node groups with spot fallback',
     'Managed node groups for general workloads with a diversified Spot baseline and an on-demand fallback for critical pods.',
     'in_progress', 'urgent', 'Leo Martins', 1, ARRAY['aws', 'kubernetes'], 3.4, NULL, 22),
    ('ORBIT', 'Publish Terraform modules for VPC and IAM',
     'Reusable modules for a three-AZ VPC, IRSA roles and GitHub OIDC, versioned and documented in the platform registry.',
     'review', 'high', 'Maya Chen', 0, ARRAY['iac', 'aws'], 4.2, NULL, 23),
    ('ORBIT', 'Configure Argo CD drift detection alerts',
     'Alert in Slack when live cluster state diverges from Git for more than five minutes, excluding autoscaled replicas.',
     'backlog', 'medium', 'Leo Martins', 7, ARRAY['gitops', 'observability'], 2.4, NULL, 24),
    ('ORBIT', 'Cut NAT Gateway spend with VPC endpoints',
     'Route ECR, S3 and CloudWatch traffic through gateway and interface endpoints. Estimated saving is $420 per month.',
     'backlog', 'high', 'Leo Martins', -3, ARRAY['cost', 'networking'], 5.4, NULL, 25),
    ('ORBIT', 'Write rollback runbook for stateful migrations',
     'Step-by-step recovery for failed schema migrations, including snapshot restore and traffic draining.',
     'in_progress', 'medium', 'Maya Chen', 3, ARRAY['docs', 'reliability'], 2.5, NULL, 26),
    ('ORBIT', 'Install kube-prometheus-stack and baseline alerts',
     'Prometheus, Grafana and Alertmanager with baseline alerts for crash loops, node pressure and certificate expiry.',
     'done', 'high', 'Leo Martins', 0, ARRAY['observability', 'kubernetes'], 5.5, 1.0, 27),
    ('ORBIT', 'Enable IRSA for backend service accounts',
     'Replaced node-instance S3 access with per-service IAM roles for service accounts and removed the shared instance profile.',
     'done', 'high', 'Maya Chen', 0, ARRAY['aws', 'security'], 4.5, 0.08, 28),
    ('ORBIT', 'Retire legacy EC2 bastion hosts',
     'All break-glass access now goes through SSM Session Manager with session logging enabled.',
     'done', 'medium', 'Leo Martins', 2, ARRAY['aws', 'cost'], 7.2, 6.0, 29)
)
INSERT INTO tasks (
  project_id, title, description, status, priority, assignee_id,
  due_date, tags, position, created_at, updated_at, completed_at
)
SELECT
  p.id,
  s.title,
  s.description,
  s.status,
  s.priority,
  m.id,
  CURRENT_DATE + s.due_in_days,
  s.tags,
  s.position,
  NOW() - (s.created_days_ago || ' days')::interval,
  CASE
    WHEN s.completed_days_ago IS NOT NULL THEN NOW() - (s.completed_days_ago || ' days')::interval
    ELSE NOW() - (s.created_days_ago || ' days')::interval + INTERVAL '2 hours'
  END,
  CASE
    WHEN s.completed_days_ago IS NOT NULL THEN NOW() - (s.completed_days_ago || ' days')::interval
    ELSE NULL
  END
FROM seed_tasks s
JOIN projects p ON p.key = s.project_key
LEFT JOIN members m ON m.name = s.assignee_name
ORDER BY s.position;

-- Project launch events
INSERT INTO activity_logs (action, project_id, project_name, project_key, detail, actor, created_at)
SELECT 'project_created', p.id, p.name, p.key, 'Project workspace created', 'You', p.created_at
FROM projects p
ORDER BY p.created_at;

-- Task created events
INSERT INTO activity_logs (
  action, task_id, task_title, project_id, project_name, project_key, to_status, detail, actor, created_at
)
SELECT
  'created', t.id, t.title, p.id, p.name, p.key, t.status, 'Task added to the board',
  COALESCE(m.name, 'You'), t.created_at
FROM tasks t
JOIN projects p ON p.id = t.project_id
LEFT JOIN members m ON m.id = t.assignee_id
ORDER BY t.created_at;

-- Work-started / review-move events
INSERT INTO activity_logs (
  action, task_id, task_title, project_id, project_name, project_key,
  from_status, to_status, detail, actor, created_at
)
SELECT
  'moved', t.id, t.title, p.id, p.name, p.key,
  CASE WHEN t.status = 'review' THEN 'in_progress' ELSE 'backlog' END,
  t.status,
  CASE WHEN t.status = 'review' THEN 'Moved to Review' ELSE 'Started work' END,
  COALESCE(m.name, 'You'),
  t.updated_at
FROM tasks t
JOIN projects p ON p.id = t.project_id
LEFT JOIN members m ON m.id = t.assignee_id
WHERE t.status IN ('in_progress', 'review')
ORDER BY t.updated_at;

-- Completion events
INSERT INTO activity_logs (
  action, task_id, task_title, project_id, project_name, project_key,
  from_status, to_status, detail, actor, created_at
)
SELECT
  'completed', t.id, t.title, p.id, p.name, p.key, 'review', 'done',
  'Moved to Done', COALESCE(m.name, 'You'), t.completed_at
FROM tasks t
JOIN projects p ON p.id = t.project_id
LEFT JOIN members m ON m.id = t.assignee_id
WHERE t.status = 'done'
ORDER BY t.completed_at;

-- A few realistic comments on cards
INSERT INTO task_comments (task_id, author_name, author_role, body, created_at)
SELECT t.id, c.author_name, c.author_role, c.body, NOW() - (c.age_days || ' days')::interval
FROM (
  VALUES
    ('Ship checkout service with idempotent payment retries', 'Maya Chen', 'Platform Engineer',
     'Retry queue is wired up. Testing duplicate webhook delivery against staging now — should have numbers by standup.', 0.04),
    ('Fix cart total mismatch on multi-currency orders', 'Arjun Rao', 'Backend Engineer',
     'Found the rounding bug: we convert currency before applying the cart-level discount. Patch is up for review.', 0.32),
    ('Stream tool-call results into chat UI', 'Nina Patel', 'Product Designer',
     'Added the streaming skeleton and tool-call chips. Needs a quick accessibility pass on the auto-scrolling region.', 0.75),
    ('Provision EKS node groups with spot fallback', 'Leo Martins', 'SRE / On-call',
     'Spot diversification is working in staging. Adding a taint so only batch workloads land there.', 1.15),
    ('Biometric unlock fails after token refresh', 'Sara Khan', 'Frontend Engineer',
     'Reproduced on Pixel 9 after the refresh token rotates. Looks like the Keystore alias changes between builds.', 1.9),
    ('Cut cold-start latency for embedding worker', 'Leo Martins', 'SRE / On-call',
     'Profiling points at model warm-up, not the queue. Proposing a min-ready pool of two replicas.', 2.6)
) AS c(task_title, author_name, author_role, body, age_days)
JOIN tasks t ON t.title = c.task_title;

INSERT INTO activity_logs (
  action, task_id, task_title, project_id, project_name, project_key, detail, actor, created_at
)
SELECT 'commented', t.id, t.title, p.id, p.name, p.key, LEFT(c.body, 160), c.author_name, c.created_at
FROM task_comments c
JOIN tasks t ON t.id = c.task_id
JOIN projects p ON p.id = t.project_id
ORDER BY c.created_at;
