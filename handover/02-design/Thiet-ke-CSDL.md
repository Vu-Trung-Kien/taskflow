# Thiết kế cơ sở dữ liệu TaskFlow

PostgreSQL 16 lưu chín bảng nghiệp vụ. Tài liệu này mô tả cấu trúc đọc từ bản phục hồi của [bộ dữ liệu mẫu](../01-database/taskflow.sql.gz). Bảng kỹ thuật `_prisma_migrations` ghi nhận sáu lần thay đổi cấu trúc và được tách khỏi sơ đồ nghiệp vụ.

## 1. Sơ đồ quan hệ

![Chín bảng nghiệp vụ của TaskFlow](ERD.png)

[Mở sơ đồ SVG để phóng to](ERD.svg). Mũi tên đi từ bảng chứa khóa ngoại đến bảng được tham chiếu. Các nhãn trên sơ đồ rút gọn tên cột, phần bên dưới ghi đầy đủ khóa ghép.

Mỗi tài khoản có thể đảm nhiệm các vai trò khác nhau trong từng dự án. Bảng `project_members` lưu vai trò hiện tại. Cột `projects.created_by_id` lưu người tạo ban đầu. Hai người có thể khác nhau sau khi chuyển quyền.

## 2. Từ điển dữ liệu

Dấu **—** trong cột mặc định nghĩa là PostgreSQL không khai báo giá trị mặc định cho cột đó. Ứng dụng có thể tự gán giá trị khi ghi. Tên khóa, cột và kiểu dữ liệu dưới đây dùng đúng tên trong PostgreSQL.

### 2.1. Tài khoản · `users`

Email được chuẩn hóa về chữ thường. Máy chủ dùng Argon2id để băm mật khẩu.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `email` | `text` | Không | — |
| `password_hash` | `text` | Không | — |
| `name` | `text` | Có | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamptz` | Không | — |

- `PRIMARY KEY (id)`

### 2.2. Phiên đăng nhập · `auth_sessions`

Mỗi phiên gắn với một tài khoản, có thời hạn tối đa 30 ngày và có thể bị thu hồi sớm.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `user_id` | `uuid` | Không | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `expires_at` | `timestamptz` | Không | — |
| `revoked_at` | `timestamptz` | Có | — |

- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE`

### 2.3. Mã làm mới · `refresh_tokens`

Mỗi lần làm mới hợp lệ tạo một bản ghi mã băm mới trong cùng phiên và thu hồi mã cũ.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `session_id` | `uuid` | Không | — |
| `token_hash` | `bpchar(64)` | Không | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `revoked_at` | `timestamptz` | Có | — |

- `PRIMARY KEY (id)`
- `FOREIGN KEY (session_id) REFERENCES auth_sessions(id) ON UPDATE CASCADE ON DELETE CASCADE`

### 2.4. Dự án · `projects`

Dự án lưu trữ vẫn giữ công việc, thành viên và lịch sử cộng tác.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `name` | `varchar(120)` | Không | — |
| `description` | `text` | Có | — |
| `created_by_id` | `uuid` | Không | — |
| `archived_at` | `timestamptz` | Có | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamptz` | Không | — |

- `FOREIGN KEY (created_by_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `PRIMARY KEY (id)`

### 2.5. Thành viên dự án · `project_members`

Mỗi cặp dự án và người dùng có một vai trò. Chỉ mục có điều kiện giới hạn mỗi dự án ở tối đa một chủ sở hữu.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `project_id` | `uuid` | Không | — |
| `user_id` | `uuid` | Không | — |
| `role` | `project_role` | Không | `'MEMBER'::project_role` |
| `joined_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |

- `PRIMARY KEY (project_id, user_id)`
- `FOREIGN KEY (project_id) REFERENCES projects(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`

### 2.6. Công việc · `tasks`

Một việc gốc có thể có nhiều việc con trực tiếp. Vị trí dùng để sắp xếp. Khóa ghép buộc việc cha và việc con thuộc cùng dự án.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `project_id` | `uuid` | Không | — |
| `parent_task_id` | `uuid` | Có | — |
| `assignee_id` | `uuid` | Có | — |
| `created_by_id` | `uuid` | Không | — |
| `title` | `varchar(200)` | Không | — |
| `description` | `text` | Có | — |
| `status` | `task_status` | Không | `'TODO'::task_status` |
| `priority` | `task_priority` | Không | `'MEDIUM'::task_priority` |
| `due_at` | `timestamptz` | Có | — |
| `deleted_at` | `timestamptz` | Có | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamptz` | Không | — |
| `position` | `float8` | Không | `65536.0` |

- `FOREIGN KEY (assignee_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `FOREIGN KEY (created_by_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (project_id) REFERENCES projects(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `FOREIGN KEY (project_id, parent_task_id) REFERENCES tasks(project_id, id) ON UPDATE CASCADE ON DELETE RESTRICT`

### 2.7. Bình luận · `task_comments`

Mỗi bình luận gắn với một tác giả và một công việc. Nội dung tối đa 5.000 ký tự.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `project_id` | `uuid` | Không | — |
| `task_id` | `uuid` | Không | — |
| `author_id` | `uuid` | Không | — |
| `body` | `varchar(5000)` | Không | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |
| `updated_at` | `timestamptz` | Không | — |

- `FOREIGN KEY (author_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id) ON UPDATE CASCADE ON DELETE RESTRICT`

### 2.8. Tệp đính kèm · `attachments`

Bản ghi lưu tên, kiểu nội dung, kích thước và khóa đối tượng. Dữ liệu nhị phân nằm trong kho S3 hoặc SeaweedFS.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `project_id` | `uuid` | Không | — |
| `task_id` | `uuid` | Không | — |
| `uploaded_by_id` | `uuid` | Không | — |
| `object_key` | `varchar(512)` | Không | — |
| `file_name` | `varchar(255)` | Không | — |
| `content_type` | `varchar(128)` | Không | — |
| `size_bytes` | `int4` | Không | — |
| `uploaded_at` | `timestamptz` | Có | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |

- `PRIMARY KEY (id)`
- `FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `FOREIGN KEY (uploaded_by_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT`

### 2.9. Thông báo · `notifications`

Mỗi thông báo có người nhận. Tác nhân có thể để trống khi hệ thống tự nhắc hạn.

| Cột | Kiểu PostgreSQL | Cho phép NULL | Mặc định |
|---|---|:---:|---|
| `id` | `uuid` | Không | `gen_random_uuid()` |
| `user_id` | `uuid` | Không | — |
| `actor_id` | `uuid` | Có | — |
| `type` | `notification_type` | Không | — |
| `title` | `varchar(255)` | Không | — |
| `message` | `text` | Không | — |
| `data` | `jsonb` | Có | — |
| `is_read` | `bool` | Không | `false` |
| `read_at` | `timestamptz` | Có | — |
| `created_at` | `timestamptz` | Không | `CURRENT_TIMESTAMP` |

- `FOREIGN KEY (actor_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE`

## 3. Kiểu liệt kê và chỉ mục

- **`project_role`**: `OWNER`, `MEMBER`, `VIEWER` (gán trong bảng `project_members`).
- **`task_status`**: `TODO`, `IN_PROGRESS`, `DONE`, `BLOCKED` (gán trong bảng `tasks`).
- **`task_priority`**: `LOW`, `MEDIUM`, `HIGH`, `URGENT` (gán trong bảng `tasks`).
- **`notification_type`**: `TASK_ASSIGNED`, `TASK_STATUS_CHANGED`, `TASK_COMMENT_CREATED`, `TASK_DUE_SOON` (gán trong bảng `notifications`).

### Chỉ mục trên bản phục hồi

Các lệnh dưới đây được trích từ `pg_indexes`. Chúng đã có trong bản sao. Không cần chạy lại sau khi khôi phục.

```sql
CREATE UNIQUE INDEX attachments_object_key_key ON public.attachments USING btree (object_key);
CREATE UNIQUE INDEX attachments_pkey ON public.attachments USING btree (id);
CREATE INDEX attachments_project_id_task_id_created_at_idx ON public.attachments USING btree (project_id, task_id, created_at);
CREATE UNIQUE INDEX auth_sessions_pkey ON public.auth_sessions USING btree (id);
CREATE INDEX auth_sessions_user_id_revoked_at_idx ON public.auth_sessions USING btree (user_id, revoked_at);
CREATE UNIQUE INDEX notifications_pkey ON public.notifications USING btree (id);
CREATE INDEX notifications_user_id_is_read_created_at_idx ON public.notifications USING btree (user_id, is_read, created_at);
CREATE UNIQUE INDEX project_members_one_owner_per_project_key ON public.project_members USING btree (project_id) WHERE (role = 'OWNER'::project_role);
CREATE UNIQUE INDEX project_members_pkey ON public.project_members USING btree (project_id, user_id);
CREATE INDEX project_members_project_id_role_idx ON public.project_members USING btree (project_id, role);
CREATE INDEX project_members_user_id_idx ON public.project_members USING btree (user_id);
CREATE INDEX projects_archived_at_idx ON public.projects USING btree (archived_at);
CREATE INDEX projects_created_by_id_idx ON public.projects USING btree (created_by_id);
CREATE UNIQUE INDEX projects_pkey ON public.projects USING btree (id);
CREATE UNIQUE INDEX refresh_tokens_pkey ON public.refresh_tokens USING btree (id);
CREATE INDEX refresh_tokens_session_id_revoked_at_idx ON public.refresh_tokens USING btree (session_id, revoked_at);
CREATE UNIQUE INDEX refresh_tokens_token_hash_key ON public.refresh_tokens USING btree (token_hash);
CREATE UNIQUE INDEX task_comments_pkey ON public.task_comments USING btree (id);
CREATE INDEX task_comments_project_id_task_id_created_at_idx ON public.task_comments USING btree (project_id, task_id, created_at);
CREATE INDEX tasks_assignee_id_status_idx ON public.tasks USING btree (assignee_id, status);
CREATE INDEX tasks_parent_task_id_idx ON public.tasks USING btree (parent_task_id);
CREATE UNIQUE INDEX tasks_pkey ON public.tasks USING btree (id);
CREATE INDEX tasks_project_id_due_at_idx ON public.tasks USING btree (project_id, due_at);
CREATE UNIQUE INDEX tasks_project_id_id_key ON public.tasks USING btree (project_id, id);
CREATE INDEX tasks_project_id_status_deleted_at_idx ON public.tasks USING btree (project_id, status, deleted_at);
CREATE INDEX tasks_project_id_status_position_idx ON public.tasks USING btree (project_id, status, "position");
CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);
CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id);
```

## 4. Vòng đời Trạng thái Thực thể (State Lifecycles)

### 4.1. Vòng đời Trạng thái Công việc (Task Status)
```text
      ┌───────────────┐
      │     TODO      │ ◄──────────┐
      └───────┬───────┘            │
              │ (cập nhật) │
              ▼                    │
      ┌───────────────┐            │
      │  IN_PROGRESS  │ ───────────┤
      └───────┬───────┘            │
              ├────────────┐       │
              ▼            ▼       │
      ┌───────────────┐  ┌─────────┴─────┐
      │     DONE      │  │    BLOCKED    │
      └───────────────┘  └───────────────┘
```
- **Quy tắc chuyển đổi**: Người dùng giữ vai trò `OWNER` hoặc `MEMBER` có thể tự do chuyển đổi giữa 4 trạng thái `TODO`, `IN_PROGRESS`, `DONE`, `BLOCKED`. Giao diện gửi trạng thái mới qua `PATCH /projects/:projectId/tasks/:taskId`.

### 4.2. Vòng đời Xóa mềm Công việc (Task Soft Deletion)
- **Hoạt động (`deletedAt = null`)**: Trạng thái mặc định khi tạo mới. Task hiển thị trên danh sách chính và tính vào Dashboard metrics.
- **Xóa mềm (`deletedAt = timestamp`)**: Đưa task vào danh sách "Đã xóa" (`includeDeleted=true`). Dữ liệu bình luận, tệp đính kèm và sub-task liên quan được bảo toàn nguyên vẹn.
- **Khôi phục (`deletedAt = null`)**: Đưa task trở lại bảng làm việc bình thường.

### 4.3. Vòng đời Lưu trữ Dự án (Project Archiving)
- **Hoạt động (`archivedAt = null`)**: Dự án mở cho các thao tác đọc và ghi theo vai trò.
- **Lưu trữ (`archivedAt = timestamp`)**: Dự án được đóng băng. Toàn bộ thành viên (kể cả Owner) chỉ có quyền đọc; mọi request thay đổi dữ liệu (task, comment, attachment) đều bị từ chối với mã lỗi HTTP 400.
- **Khôi phục (`archivedAt = null`)**: Chỉ `OWNER` mới có quyền kích hoạt API khôi phục dự án.

### 4.4. Vòng đời Phiên làm việc & Token Xoay vòng (Session & Token Rotation)
```text
[Đăng nhập] ──> Tạo AuthSession (expires_at = now + 30 ngày)
                     │
                     ▼
           Tạo RefreshToken_1 (token_hash_1, revoked_at = null)
                     │
          (Gọi API POST /auth/refresh)
                     │
                     ├─► Cũ: RefreshToken_1.revoked_at = now()
                     └─► Mới: Tạo RefreshToken_2 (token_hash_2, revoked_at = null)
                     │
           (Phát hiện Replay Attack: Dùng lại RefreshToken_1)
                     │
                     ▼
       AuthSession.revoked_at = now() (Thu hồi toàn bộ phiên đăng nhập)
```

### 4.5. Vòng đời Xác thực Tệp đính kèm (Attachment Verification)
- **Chờ tải (`uploadedAt = null`)**: Bản ghi metadata được tạo tạm thời khi cấp Presigned URL tải lên.
- **Kích hoạt (`uploadedAt = timestamp`)**: Chỉ sau khi trình duyệt tải tệp thành công lên S3 và gọi API xác nhận; backend thực hiện S3 `HeadObject` xác minh tệp tồn tại thực tế và có dung lượng hợp lệ thì mới cập nhật `uploadedAt`.

### 4.6. Vòng đời Thông báo (Notification Read State)
- **Chưa đọc (`isRead = false, readAt = null`)**: Đóng góp vào số lượng đếm hiển thị trên badge chuông thông báo.
- **Đã đọc (`isRead = true, readAt = timestamp`)**: Được đánh dấu khi người dùng click xem thông báo hoặc bấm "Đánh dấu tất cả là đã đọc".

---

## 5. Các Bất biến Toàn vẹn Dữ liệu (Data Invariants)

Để ngăn ngừa lỗi rò rỉ dữ liệu chéo (cross-project data leak) và vi phạm logic nghiệp vụ, cơ sở dữ liệu và mã nguồn cùng thực thi các bất biến sau:

1. **Bất biến Cách ly Dự án (Project Isolation)**:
   - Khóa ngoại giữa `tasks` (con) và `tasks` (cha) ràng buộc theo cặp: `FOREIGN KEY (project_id, parent_task_id) REFERENCES tasks(project_id, id) ON DELETE RESTRICT`. Điều này đảm bảo công việc con bắt buộc phải cùng dự án với công việc cha.
   - Các bảng phụ thuộc `task_comments` và `attachments` đều chứa cả hai cột `project_id` và `task_id`, liên kết chặt chẽ tới khóa phức hợp `(project_id, id)` của bảng `tasks`.
2. **Bất biến Một Chủ sở hữu Duy nhất (Single Owner Invariant)**:
   - Mỗi dự án tại mọi thời điểm luôn tồn tại đúng một bản ghi `project_members` có `role = 'OWNER'`.
   - Khi chuyển quyền sở hữu, logic backend bắt buộc chạy trong transaction để đồng thời thăng cấp thành viên mới và hạ cấp Owner cũ về `MEMBER`. Owner không thể tự rời nhóm nếu chưa chuyển quyền.
3. **Bất biến Công việc con Tối đa Một Cấp (Max 1-level Sub-task)**:
   - Một task có `parentTaskId != null` tuyệt đối không được phép làm task cha cho một task khác. Logic này được chặn ngay tại tầng Service (`TaskService.create`).
4. **Bất biến Giới hạn Tuyệt đối của Phiên (Session Cap Invariant)**:
   - Cột `auth_sessions.expires_at` có giá trị cố định `createdAt + 30 days`. Logic xoay vòng Refresh token tuyệt đối không cập nhật cột này nhằm đảm bảo phiên làm việc bị chấm dứt bắt buộc sau 30 ngày.
5. **Bất biến Chống Tấn công Phát lại Token (Replay Detection Invariant)**:
   - Nếu một `RefreshToken` có `revokedAt != null` được gửi tới endpoint làm mới token, hệ thống lập tức thu hồi toàn bộ `AuthSession` bằng cách cập nhật `auth_sessions.revokedAt = now()`.
6. **Bất biến Chuẩn hóa Email (Email Canonicalization)**:
   - Email người dùng luôn được hàm tiện ích chuẩn hóa về chữ thường (`email.trim().toLowerCase()`) trước khi thực hiện truy vấn hoặc lưu trữ trong bảng `users`, bảo toàn tính duy nhất mà không phụ thuộc extension ngoài của PostgreSQL.
7. **Ràng buộc Xóa Dữ liệu (Cascade / Restrict Rules)**:
   - Xóa `User`: Cascade xóa `auth_sessions` (và `refresh_tokens`), cascade xóa `notifications` nhận; nhưng `RESTRICT` đối với `projects`, `tasks`, `comments`, `attachments` đã tạo để bảo vệ toàn vẹn lịch sử dữ liệu nhóm.
   - Xóa `Project`: `RESTRICT` nếu còn thành viên hoặc task. Dự án được quản lý qua cơ chế lưu trữ (`archivedAt`) thay vì xóa vật lý.
