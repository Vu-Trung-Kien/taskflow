import { PrismaPg } from '@prisma/adapter-pg';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { hash } from 'argon2';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PrismaClient,
  ProjectRole,
  TaskPriority,
  TaskStatus,
} from '../src/generated/prisma/client';

const env = process.env;
const url = new URL(env.DATABASE_URL ?? 'about:blank');
if (
  env.NODE_ENV !== 'development' ||
  url.host !== '127.0.0.1:55432' ||
  url.protocol !== 'postgresql:' ||
  url.pathname !== '/taskflow_demo' ||
  url.search ||
  env.S3_ENDPOINT !== 'http://127.0.0.1:58333' ||
  env.S3_BUCKET !== 'taskflow-demo' ||
  !env.S3_ACCESS_KEY ||
  !env.S3_SECRET_KEY ||
  !env.DEMO_PASSWORD ||
  env.DEMO_PASSWORD.length < 16
) {
  throw new Error('Chỉ dùng bộ demo cục bộ. Xem docs/database/Huong-dan.md.');
}
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url.href }),
});
const storage = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
  },
});
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const id = (kind: number, n: number) =>
  '03000000-0000-4000-8000-' + String(kind * 10000 + n + 1).padStart(12, '0');
const names = [
  'Cổng sinh viên',
  'Lịch phòng học',
  'Thư viện số',
  'Sổ tay tân sinh viên',
  'Ngày hội việc làm',
  'Bản đồ trường',
  'Đăng ký học phần',
  'Quản lý học bổng',
  'Câu lạc bộ',
  'Khảo sát môn học',
];
const phases = [
  'Xác định yêu cầu',
  'Thiết kế giao diện',
  'Xây dựng API',
  'Kiểm thử',
  'Nghiệm thu',
];
const features = ['tra cứu', 'phân quyền', 'thông báo', 'báo cáo'];
const people = range(30).map((i) => ({
  id: id(1, i),
  email:
    (['owner', 'member', 'viewer'][i] ?? 'user' + (i + 1)) + '@example.test',
  name:
    ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Vũ'][Math.floor(i / 6)] +
    ' ' +
    ['Minh Anh', 'Hải Đăng', 'Thu Hà', 'Phương Linh', 'Gia Huy', 'Quỳnh Chi'][
      i % 6
    ],
}));
const projects = names.map((name, p) => ({
  id: id(2, p),
  name,
  createdById: people[0].id,
  description: 'Dự án thực hành • ' + name,
  archivedAt: p === 9 ? new Date() : null,
}));
const team = (p: number) => [
  0,
  1,
  2,
  ...range(5).map((i) => 3 + ((5 * p + i) % 27)),
];
const members = projects.flatMap(({ id: projectId }, p) =>
  team(p).map((i) => ({
    projectId,
    userId: people[i].id,
    role:
      i === 0
        ? ProjectRole.OWNER
        : i === 2
          ? ProjectRole.VIEWER
          : ProjectRole.MEMBER,
  })),
);
const title = (t: number) =>
  phases[t % 5] + ' • ' + features[Math.floor(t / 5)];
const tasks = projects.flatMap(({ id: projectId }, p) =>
  range(30).map((t) => ({
    id: id(3, 30 * p + t),
    projectId,
    createdById: people[0].id,
    title: t < 20 ? title(t) : 'Rà soát • ' + title(t - 20),
    parentTaskId: t < 20 ? null : id(3, 30 * p + t - 20),
    assigneeId: people[team(p).filter((i) => i !== 0 && i !== 2)[t % 6]].id,
    position: 65536 * (t + 1),
    status: Object.values(TaskStatus)[t % 4],
    priority: Object.values(TaskPriority)[(Math.floor(t / 4) + p) % 4],
    dueAt: new Date(Date.now() + (t - 8) * 86400000),
    deletedAt: t === 29 ? new Date() : null,
  })),
);
const comments = projects.flatMap(({ id: projectId }, p) =>
  range(50).map((i) => ({
    id: id(4, p * 50 + i),
    projectId,
    taskId: tasks[p * 30 + (i % 25)].id,
    authorId: people[i < 25 ? 0 : 1].id,
    body:
      i < 25
        ? 'Vui lòng đối chiếu với tiêu chí nghiệm thu trước khi bàn giao.'
        : 'Đã nhận yêu cầu, mình sẽ cập nhật kết quả trong buổi họp nhóm.',
  })),
);
const notifications = tasks
  .filter((_, i) => i % 30 < 20)
  .map((task, i) => ({
    id: id(5, i),
    userId: task.assigneeId,
    actorId: task.createdById,
    type: 'TASK_ASSIGNED' as const,
    title: 'Bạn được giao công việc',
    message: task.title,
    data: { projectId: task.projectId, taskId: task.id },
    isRead: i % 2 === 0,
    readAt: i % 2 === 0 ? new Date() : null,
  }));
const files = projects.flatMap((project, p) =>
  range(3).map((t) => {
    const task = tasks[p * 30 + t],
      key = id(6, p * 3 + t);
    const body = Buffer.from(
      [
        project.name,
        task.title,
        'Tiêu chí nghiệm thu',
        '- Đúng phạm vi phân quyền',
        '- Có minh chứng kiểm thử',
        '',
      ].join('\n'),
    );
    return {
      body,
      row: {
        id: key,
        projectId: project.id,
        taskId: task.id,
        uploadedById: people[1].id,
        objectKey: project.id + '/' + task.id + '/' + key,
        fileName: 'nghiem-thu-' + (p + 1) + '-' + (t + 1) + '.txt',
        contentType: 'text/plain',
        sizeBytes: body.length,
        uploadedAt: new Date(),
      },
    };
  }),
);

async function main() {
  const restore = process.argv.includes('--restore');
  const existing = await db.user.count();
  if (existing || restore) {
    const matched = await db.user.count({
      where: { OR: people.map(({ id, email }) => ({ id, email })) },
    });
    if (matched !== people.length)
      throw new Error('Cần CSDL trống hoặc đúng bộ dữ liệu demo.');
  }
  if (!existing || restore) {
    const users: Array<(typeof people)[number] & { passwordHash: string }> = [];
    for (const person of people)
      users.push({ ...person, passwordHash: await hash(env.DEMO_PASSWORD!) });
    await db.$transaction(async (tx) => {
      if (restore) {
        for (const { id, passwordHash } of users)
          await tx.user.update({ where: { id }, data: { passwordHash } });
        return;
      }
      await tx.user.createMany({ data: users });
      await tx.project.createMany({ data: projects });
      await tx.projectMember.createMany({ data: members });
      await tx.task.createMany({ data: tasks });
      await tx.taskComment.createMany({ data: comments });
      await tx.notification.createMany({ data: notifications });
      await tx.attachment.createMany({ data: files.map((f) => f.row) });
    });
  }
  // The database transaction can finish before S3. A retry repairs missing demo objects.
  for (const { row, body } of files) {
    const dest = { Bucket: env.S3_BUCKET, Key: row.objectKey };
    await storage.send(
      new PutObjectCommand({
        ...dest,
        Body: body,
        ContentType: row.contentType,
      }),
    );
    const result = await storage.send(new GetObjectCommand(dest));
    if (!result.Body || !body.equals(await result.Body.transformToByteArray()))
      throw new Error(row.fileName);
    if (env.DEMO_EXPORT_DIR) {
      await mkdir(env.DEMO_EXPORT_DIR, { recursive: true });
      await writeFile(join(env.DEMO_EXPORT_DIR, row.fileName), body);
    }
  }
  console.log(
    'Đã kiểm tra 30 tệp. Số người dùng, dự án, công việc:',
    await db.user.count(),
    await db.project.count(),
    await db.task.count(),
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    storage.destroy();
    await db.$disconnect();
  });
