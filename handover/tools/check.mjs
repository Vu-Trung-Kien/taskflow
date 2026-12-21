// Exercise the restored demo through the real Vite proxy. Never serialize tokens or signed URLs.
import { strict as assert } from 'node:assert';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve(process.argv[2] || 'results');
await mkdir(output, { recursive: true });
const project = '/projects/03000000-0000-4000-8000-000000020001';
const task = project + '/tasks/03000000-0000-4000-8000-000000030001';
const attachment =
  task + '/attachments/03000000-0000-4000-8000-000000060001/download';
const inputs = [],
  results = [],
  tokens = {};
const save = (name, data) =>
  writeFile(resolve(output, name), JSON.stringify(data, null, 2) + '\n');
const password = process.env.DEMO_PASSWORD;
assert(password);
async function test(
  name,
  role,
  path,
  code,
  expected,
  validate,
  body,
  method = body ? 'POST' : 'GET',
) {
  const id = 'API-' + String(inputs.length + 1).padStart(2, '0');
  const request = { id, name, role, method, path, code, expected };
  if (body)
    request.body = body.password
      ? { email: body.email, password: '{{demoPassword}}' }
      : body;
  inputs.push(request);
  const start = performance.now();
  const response = await fetch('http://127.0.0.1:5173' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(tokens[role] ? { Authorization: 'Bearer ' + tokens[role] } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
  });
  assert.equal(response.status, code, id);
  const data = path.endsWith('/export')
    ? await response.text()
    : await response.json();
  const actual = await validate(data);
  assert.deepEqual(actual, expected, id);
  results.push({
    id,
    status: response.status,
    actual,
    ms: Math.round(performance.now() - start),
    passed: true,
  });
  console.log(id, name, 'OK');
}
await test(
  'Chặn khách chưa đăng nhập',
  'guest',
  '/projects',
  401,
  401,
  (d) => d.statusCode,
);
for (const role of ['owner', 'member', 'viewer']) {
  const email = role + '@example.test';
  await test(
    'Đăng nhập ' + role,
    role,
    '/auth/login',
    200,
    email,
    (d) => {
      assert(d.accessToken);
      tokens[role] = d.accessToken;
      return d.user.email;
    },
    { email, password },
  );
}
await test('Ẩn dự án lưu trữ', 'owner', '/projects', 200, 9, (d) => d.length);
await test(
  'Hiện dự án lưu trữ',
  'owner',
  '/projects?includeArchived=true',
  200,
  10,
  (d) => d.length,
);
await test(
  'Ba vai trò trong dự án',
  'owner',
  project + '/members',
  200,
  { OWNER: 1, MEMBER: 6, VIEWER: 1 },
  (d) =>
    Object.fromEntries(
      ['OWNER', 'MEMBER', 'VIEWER'].map((r) => [
        r,
        d.filter((m) => m.role === r).length,
      ]),
    ),
);
await test(
  'Từ chối đổi tên bởi thành viên',
  'member',
  project,
  403,
  403,
  (d) => d.statusCode,
  { name: 'Cổng sinh viên' },
  'PATCH',
);
await test(
  'Từ chối tạo việc bởi người xem',
  'viewer',
  project + '/tasks',
  403,
  403,
  (d) => d.statusCode,
  { title: 'Không đủ quyền' },
);
await test(
  'Ẩn công việc xóa mềm',
  'member',
  project + '/tasks',
  200,
  29,
  (d) => d.length,
);
await test(
  'Lọc việc hoàn thành',
  'viewer',
  project + '/tasks?status=DONE',
  200,
  7,
  (d) => {
    assert(d.every((t) => t.status === 'DONE'));
    return d.length;
  },
);
await test(
  'Từ chối trạng thái sai',
  'owner',
  project + '/tasks?status=BAD',
  400,
  400,
  (d) => d.statusCode,
);
await test(
  'Đối chiếu thống kê',
  'owner',
  project + '/metrics',
  200,
  { tasks: 29, members: 8, comments: 50, attachments: 3 },
  (d) => ({
    tasks: d.tasks.total,
    members: d.members.total,
    comments: d.activity.totalComments,
    attachments: d.activity.totalAttachments,
  }),
);
await test(
  'Đọc bình luận',
  'member',
  task + '/comments',
  200,
  2,
  (d) => d.length,
);
await test(
  'So khớp nội dung tệp',
  'viewer',
  attachment,
  200,
  true,
  async (d) => {
    const url = new URL(d.downloadUrl);
    assert.equal(url.origin, 'http://127.0.0.1:58333');
    const file = await fetch(url, { redirect: 'error' });
    assert(file.ok);
    return (
      await readFile(
        new URL(
          '../01-database/attachments/nghiem-thu-1-1.txt',
          import.meta.url,
        ),
      )
    ).equals(new Uint8Array(await file.arrayBuffer()));
  },
);
await test(
  'Xuất CSV đúng số dòng dữ liệu',
  'owner',
  project + '/tasks/export',
  200,
  29,
  async (d) => {
    await writeFile(resolve(output, 'tasks.csv'), d);
    return d.trim().split(/\r?\n/).length - 1;
  },
);
await save('input.json', inputs);
await save('output.json', results);
