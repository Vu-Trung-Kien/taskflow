# Kết quả kiểm thử TaskFlow

[Báo cáo và nhận xét](Bao-cao.md) · [Kịch bản API](#api) · [Kiểm thử tự động](#auto) · [Kiểm tra cơ sở dữ liệu](#db)

## 1. Tổng hợp

Bộ kiểm thử gồm **80 ca đạt trên 80 ca đã chạy**. 11 chỉ tiêu SQL được kiểm tra riêng. Thời gian trong các bảng bên dưới tính theo mili giây của lần chạy ghi trong bộ minh chứng.

| Phạm vi | Số ca | Đạt | Chưa đạt | Tỷ lệ |
| --- | --- | --- | --- | --- |
| Backend • Unit | 39 | 39 | 0 | 100% |
| Backend • E2E | 13 | 13 | 0 | 100% |
| Frontend • Vitest | 12 | 12 | 0 | 100% |
| API • Bản phục hồi | 16 | 16 | 0 | 100% |
| **Tổng** | 80 | 80 | 0 | 100% |

### Biểu đồ số ca đạt

Mỗi ký tự █ biểu diễn một ca đạt.

```text
Backend • Unit       ███████████████████████████████████████ 39
Backend • E2E        █████████████ 13
Frontend • Vitest    ████████████ 12
API • Bản phục hồi   ████████████████ 16
```

<a id="api"></a>

## 2. Kịch bản API

[Dữ liệu đầu vào](data/input.json) · [Phản hồi đã trích lọc](data/output.json) · [CSV thực tế](data/tasks.csv)

Cột kỳ vọng và thực tế ghi mã HTTP. Giá trị sau dấu • là nội dung được đối chiếu thêm. Các yêu cầu sai quyền hoặc sai trạng thái đạt khi máy chủ từ chối đúng như dự kiến.

| Mã | Kịch bản | Vai trò | Kỳ vọng | Thực tế | ms | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| API-01 | Chặn khách chưa đăng nhập | guest | `401` | `401` | 79 | Đạt |
| API-02 | Đăng nhập owner | owner | `200 • owner@example.test` | `200 • owner@example.test` | 188 | Đạt |
| API-03 | Đăng nhập member | member | `200 • member@example.test` | `200 • member@example.test` | 128 | Đạt |
| API-04 | Đăng nhập viewer | viewer | `200 • viewer@example.test` | `200 • viewer@example.test` | 62 | Đạt |
| API-05 | Ẩn dự án lưu trữ | owner | `200 • 9` | `200 • 9` | 25 | Đạt |
| API-06 | Hiện dự án lưu trữ | owner | `200 • 10` | `200 • 10` | 21 | Đạt |
| API-07 | Ba vai trò trong dự án | owner | `200 • {"OWNER": 1, "MEMBER": 6, "VIEWER": 1}` | `200 • {"OWNER": 1, "MEMBER": 6, "VIEWER": 1}` | 14 | Đạt |
| API-08 | Từ chối đổi tên bởi thành viên | member | `403` | `403` | 9 | Đạt |
| API-09 | Từ chối tạo việc bởi người xem | viewer | `403` | `403` | 9 | Đạt |
| API-10 | Ẩn công việc xóa mềm | member | `200 • 29` | `200 • 29` | 19 | Đạt |
| API-11 | Lọc việc hoàn thành | viewer | `200 • 7` | `200 • 7` | 16 | Đạt |
| API-12 | Từ chối trạng thái sai | owner | `400` | `400` | 9 | Đạt |
| API-13 | Đối chiếu thống kê | owner | `200 • {"tasks": 29, "members": 8, "comments": 50, "attachments": 3}` | `200 • {"tasks": 29, "members": 8, "comments": 50, "attachments": 3}` | 68 | Đạt |
| API-14 | Đọc bình luận | member | `200 • 2` | `200 • 2` | 14 | Đạt |
| API-15 | So khớp nội dung tệp | viewer | `200 • true` | `200 • true` | 30 | Đạt |
| API-16 | Xuất CSV đúng số dòng dữ liệu | owner | `200 • 29` | `200 • 29` | 18 | Đạt |

### Yêu cầu theo mã ca

Các đường dẫn dưới đây dùng ba ký hiệu rút gọn. Đường dẫn đầy đủ có trong [input.json](data/input.json). Biến `{{demoPassword}}` đại diện cho mật khẩu demo được cấp riêng.

- `{P}` = `/projects/03000000-0000-4000-8000-000000020001`
- `{T}` = `/tasks/03000000-0000-4000-8000-000000030001`
- `{A}` = `/attachments/03000000-0000-4000-8000-000000060001`

| Mã | Phương thức và đường dẫn | JSON gửi lên |
| --- | --- | --- |
| API-01 | `GET /projects` | — |
| API-02 | `POST /auth/login` | `{"email": "owner@example.test", "password": "{{demoPassword}}"}` |
| API-03 | `POST /auth/login` | `{"email": "member@example.test", "password": "{{demoPassword}}"}` |
| API-04 | `POST /auth/login` | `{"email": "viewer@example.test", "password": "{{demoPassword}}"}` |
| API-05 | `GET /projects` | — |
| API-06 | `GET /projects?includeArchived=true` | — |
| API-07 | `GET {P}/members` | — |
| API-08 | `PATCH {P}` | `{"name": "Cổng sinh viên"}` |
| API-09 | `POST {P}/tasks` | `{"title": "Không đủ quyền"}` |
| API-10 | `GET {P}/tasks` | — |
| API-11 | `GET {P}/tasks?status=DONE` | — |
| API-12 | `GET {P}/tasks?status=BAD` | — |
| API-13 | `GET {P}/metrics` | — |
| API-14 | `GET {P}{T}/comments` | — |
| API-15 | `GET {P}{T}{A}/download` | — |
| API-16 | `GET {P}/tasks/export` | — |

<a id="auto"></a>

## 3. Kiểm thử tự động

[Kết quả gốc của Jest và Vitest](data/automated.json). Các nhóm bên dưới ghi rõ tệp kiểm thử trong mã nguồn ứng dụng. Tên ca và trạng thái giữ nguyên theo công cụ chạy thử.

### `backend/src/auth/auth.service.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-01 | AuthService - changePassword throws UnauthorizedException if user is not found | passed | 127 |
| UNIT-02 | AuthService - changePassword throws UnauthorizedException if current password is wrong | passed | 165 |
| UNIT-03 | AuthService - changePassword throws BadRequestException if new password matches existing password | passed | 167 |
| UNIT-04 | AuthService - changePassword updates password and revokes other sessions successfully | passed | 225 |
| UNIT-05 | AuthService - changePassword updateProfile throws UnauthorizedException if user is not found | passed | 3 |
| UNIT-06 | AuthService - changePassword updateProfile updates user display name and returns AuthUser | passed | 2 |

### `backend/src/auth/auth.controller.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-07 | AuthController should be defined | passed | 62 |
| UNIT-08 | AuthController has ThrottlerGuard applied to register, login, and changePassword endpoints | passed | 4 |
| UNIT-09 | AuthController register registers user and sets refresh cookie | passed | 6 |
| UNIT-10 | AuthController login authenticates user and sets refresh cookie | passed | 2 |
| UNIT-11 | AuthController changePassword delegates to authService.changePassword with userId, dto, and sessionId | passed | 2 |
| UNIT-12 | AuthController updateProfile delegates to authService.updateProfile with userId and dto | passed | 2 |

### `backend/src/notifications/task-due-scheduler.service.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-13 | TaskDueSchedulerService checkDueTasks creates TASK_DUE_SOON notification for tasks due within window | passed | 52 |
| UNIT-14 | TaskDueSchedulerService checkDueTasks falls back to createdById if assigneeId is null | passed | 3 |
| UNIT-15 | TaskDueSchedulerService checkDueTasks skips task if notification was already sent within 24 hours | passed | 2 |
| UNIT-16 | TaskDueSchedulerService checkDueTasks skips task if no recipient can be resolved | passed | 2 |
| UNIT-17 | TaskDueSchedulerService handleCron executes checkDueTasks successfully | passed | 2 |
| UNIT-18 | TaskDueSchedulerService handleCron catches and logs errors without throwing | passed | 2 |

### `backend/src/tasks/task.service.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-19 | TaskService list orders tasks by position asc and createdAt desc | passed | 54 |
| UNIT-20 | TaskService create calculates next position when position is not specified | passed | 3 |
| UNIT-21 | TaskService create uses explicit position when provided | passed | 2 |
| UNIT-22 | TaskService update updates position and status | passed | 2 |

### `backend/src/health/health.controller.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-23 | HealthController live trả về ok và không chạm DB | passed | 67 |
| UNIT-24 | HealthController ready trả về ok khi DB trả lời | passed | 6 |
| UNIT-25 | HealthController ready trả về 503 khi DB lỗi và không lộ chi tiết lỗi | passed | 9 |

### `backend/src/collaboration/s3-storage.service.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-26 | S3StorageService signs an upload for the browser-facing endpoint and caps its expiry at five minutes | passed | 74 |
| UNIT-27 | S3StorageService rejects a partial static credential configuration | passed | 4 |

### `backend/src/version/version.controller.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-28 | VersionController returns build metadata from configuration | passed | 51 |
| UNIT-29 | VersionController uses unknown when build metadata is unavailable | passed | 2 |

### `backend/src/notifications/notification.controller.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-30 | NotificationController delegates listing notifications to service | passed | 63 |
| UNIT-31 | NotificationController delegates markAsRead to service | passed | 3 |
| UNIT-32 | NotificationController delegates markAllAsRead to service | passed | 2 |

### `backend/src/notifications/notification.service.spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UNIT-33 | NotificationService list returns notifications and unread count | passed | 52 |
| UNIT-34 | NotificationService markAsRead throws NotFoundException if notification does not exist | passed | 3 |
| UNIT-35 | NotificationService markAsRead returns directly if already marked read | passed | 2 |
| UNIT-36 | NotificationService markAsRead updates isRead to true if unread | passed | 2 |
| UNIT-37 | NotificationService markAllAsRead updates all unread notifications for user | passed | 2 |
| UNIT-38 | NotificationService createNotification does not create notification if actor is recipient | passed | 1 |
| UNIT-39 | NotificationService createNotification creates notification if actor is different | passed | 2 |

### `backend/test/projects-tasks.e2e-spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| E2E-01 | Projects and tasks (e2e) enforces project roles, project isolation, task hierarchy, archive, and soft-delete | passed | 717 |
| E2E-02 | Projects and tasks (e2e) returns project metrics including tasks by status, priority, overdue, and member breakdown | passed | 313 |
| E2E-03 | Projects and tasks (e2e) exports tasks as CSV with UTF-8 BOM, appropriate headers and handles permissions | passed | 285 |

### `backend/test/collaboration.e2e-spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| E2E-04 | Collaboration (e2e) enforces project roles for comments and attachment upload workflows | passed | 670 |

### `backend/test/auth.e2e-spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| E2E-05 | Authentication (e2e) registers a user, sets an HttpOnly refresh cookie, and authenticates access JWT | passed | 441 |
| E2E-06 | Authentication (e2e) rotates refresh tokens and revokes the session if an old token is replayed | passed | 87 |
| E2E-07 | Authentication (e2e) rejects passwords shorter than the registration minimum | passed | 3 |

### `backend/test/health.e2e-spec.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| E2E-08 | Health (e2e) khi DB hoạt động GET /health/live trả 200 | passed | 14 |
| E2E-09 | Health (e2e) khi DB hoạt động GET /health/ready trả 200 và database up | passed | 49 |
| E2E-10 | Health (e2e) khi DB hoạt động GET /version trả về build metadata | passed | 4 |
| E2E-11 | Health (e2e) khi DB hoạt động GET / không còn tồn tại (404) | passed | 4 |
| E2E-12 | Health (e2e) khi DB không truy cập được GET /health/live vẫn trả 200 | passed | 3 |
| E2E-13 | Health (e2e) khi DB không truy cập được GET /health/ready trả 503, database down, không lộ chi tiết | passed | 3 |

### `frontend/src/api.test.ts`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UI-01 | apiRequest sends authenticated requests with credentials and parses JSON | passed | 6.51 |
| UI-02 | apiRequest exposes backend validation errors instead of hiding them | passed | 1.62 |
| UI-03 | apiRequest refreshes the access token after an authenticated request expires | passed | 1.31 |
| UI-04 | apiRequest fetches project metrics successfully | passed | 0.73 |
| UI-05 | apiRequest downloads task CSV export as a Blob | passed | 1.57 |
| UI-06 | apiRequest fetches notifications list and unread count | passed | 0.5 |
| UI-07 | apiRequest marks a notification as read and marks all as read | passed | 0.8 |

### `frontend/src/auth.test.tsx`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UI-08 | authentication screen displays backend login failures to the user | passed | 119.6 |

### `frontend/src/redesign.test.tsx`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UI-09 | TaskRow list component renders task row details properly | passed | 104.24 |
| UI-10 | MembersPanel component renders member roster and allows owner management actions | passed | 99.05 |
| UI-11 | DashboardPanel component fetches metrics and renders cards | passed | 44.09 |

### `frontend/src/pages/ProjectsPage.test.tsx`

| Mã | Kịch bản và kỳ vọng | Thực tế | ms |
| --- | --- | --- | --- |
| UI-12 | shows only projects that match the selected archive view | passed | 228.51 |

<a id="db"></a>

## 4. Kiểm tra cơ sở dữ liệu

Kết quả từ [database.csv](data/database.csv), đối chiếu bằng [verify.sql](../../database/verify.sql). Chỉ tiêu `subtasks` là một phần của `tasks`.

| Chỉ tiêu | Kỳ vọng | Thực tế | Kết quả |
| --- | --- | --- | --- |
| attachments | 30 | 30 | Đạt |
| invalid_assignee | 0 | 0 | Đạt |
| migrations | 6 | 6 | Đạt |
| notifications | 200 | 200 | Đạt |
| owners | 10 | 10 | Đạt |
| project_members | 80 | 80 | Đạt |
| projects | 10 | 10 | Đạt |
| subtasks | 100 | 100 | Đạt |
| task_comments | 500 | 500 | Đạt |
| tasks | 300 | 300 | Đạt |
| users | 30 | 30 | Đạt |
