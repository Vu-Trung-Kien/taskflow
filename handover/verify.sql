-- Fail on an incomplete import, even if all tables exist.
WITH counts AS (
  SELECT 'users' AS relation, 30 AS expected, count(*) AS actual FROM users
  UNION ALL SELECT 'projects', 10, count(*) FROM projects
  UNION ALL SELECT 'project_members', 80, count(*) FROM project_members
  UNION ALL SELECT 'tasks', 300, count(*) FROM tasks
  UNION ALL SELECT 'subtasks', 100, count(*) FROM tasks WHERE parent_task_id IS NOT NULL
  UNION ALL SELECT 'task_comments', 500, count(*) FROM task_comments
  UNION ALL SELECT 'attachments', 30, count(*) FROM attachments WHERE uploaded_at IS NOT NULL
  UNION ALL SELECT 'notifications', 200, count(*) FROM notifications WHERE type = 'TASK_ASSIGNED'
  UNION ALL SELECT 'owners', 10, count(DISTINCT project_id) FROM project_members WHERE role = 'OWNER'
  UNION ALL SELECT 'invalid_assignee', 0, count(*) FROM tasks t WHERE NOT EXISTS
    (SELECT 1 FROM project_members m WHERE m.project_id=t.project_id AND m.user_id=t.assignee_id AND m.role <> 'VIEWER')
  UNION ALL SELECT 'migrations', 6, count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL
)
SELECT *, actual=expected AS ok FROM counts ORDER BY relation;
