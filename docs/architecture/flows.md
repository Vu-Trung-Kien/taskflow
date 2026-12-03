# Đặc tả Các Luồng Hoạt động Trọng yếu (Architectural Flows)

Tài liệu này đặc tả chi tiết 4 luồng hoạt động then chốt của hệ thống TaskFlow: từ xác thực phiên làm việc, quản lý công việc gắn liền thông báo, tải tệp đính kèm an toàn qua S3 đến chu trình phát hành tự động CI/CD. Mỗi luồng được mô tả qua điểm vào, các bước thực thi theo file/hàm thật, sơ đồ tuần tự Mermaid, nhánh lỗi và các tác dụng phụ của hệ thống.

---

## 1. Luồng Xác thực & Xoay vòng Token (Auth & Token Rotation)

Luồng đảm bảo việc cấp phát và làm mới phiên đăng nhập an toàn theo mô hình token kép (Dual-token pattern), áp dụng thuật toán băm mật khẩu Argon2id, cookie `HttpOnly` và cơ chế tự động hủy phiên khi phát hiện tấn công phát lại (Replay Attack).

### 1.1. Điểm vào (Entry Points)
- **Đăng ký tài khoản**: `POST /auth/register` $\rightarrow$ `AuthController.register` (`backend/src/auth/auth.controller.ts`)
- **Đăng nhập**: `POST /auth/login` $\rightarrow$ `AuthController.login` (`backend/src/auth/auth.controller.ts`)
- **Làm mới phiên (Token Rotation)**: `POST /auth/refresh` $\rightarrow$ `AuthController.refresh` (`backend/src/auth/auth.controller.ts`)
- **Đăng xuất**: `POST /auth/logout` $\rightarrow$ `AuthController.logout` (`backend/src/auth/auth.controller.ts`)

### 1.2. Các bước thực thi theo hàm/file thật
1. **Đăng nhập (`AuthService.login` trong `backend/src/auth/auth.service.ts`)**:
   - Nhận DTO từ `LoginDto`, chuẩn hóa email về chữ thường qua `AuthService.normalizeEmail`.
   - Tìm người dùng trong cơ sở dữ liệu qua `PrismaService.user.findUnique`.
   - *Khẳng định bảo mật băm Argon2id và chống Timing Attack*: Mật khẩu được băm bằng thuật toán Argon2id (`type: argon2.argon2id` trong `backend/src/auth/auth.service.ts`). Nếu không tìm thấy người dùng, hệ thống vẫn thực thi hàm xác minh mật khẩu giả lập `argon2.verify(dummyPasswordHash, dto.password)` (khai báo tại `const dummyPasswordHash = argon2.hash(...)` trong `backend/src/auth/auth.service.ts`) để đảm bảo thời gian xử lý đồng nhất, chống timing attack.
   - Nếu mật khẩu khớp, gọi hàm khởi tạo phiên `AuthService.startSession`.
   - *Khẳng định bảo mật giới hạn phiên 30 ngày*: Trong transaction cơ sở dữ liệu, bản ghi `AuthSession` được tạo với `expiresAt = now + 30 days` (`SESSION_TTL_MILLISECONDS = 30 * 24 * 60 * 60 * 1000` trong `backend/src/auth/auth.service.ts`).
   - Bản ghi `RefreshToken` đầu tiên được tạo lưu mã băm `token_hash = SHA256(rawToken)` (`createHash('sha256')` trong `backend/src/auth/auth.service.ts`).
   - *Khẳng định bảo mật thời hạn JWT Access Token (15 phút)*: Sinh JWT Access Token qua `JwtService.signAsync` với `expiresIn: ACCESS_TOKEN_TTL_SECONDS` (`const ACCESS_TOKEN_TTL_SECONDS = 15 * 60` tức 900 giây / 15 phút trong `backend/src/auth/auth.service.ts`).
   - Trả về payload cho controller. `AuthController.respondWithSession` ghi cookie `taskflow_refresh` (`httpOnly: true`, `sameSite: 'lax'`, `path: '/auth'`, `secure: production` trong `backend/src/auth/auth.controller.ts`) và trả JWT trong body.
2. **Xoay vòng Token (`AuthService.refresh` trong `backend/src/auth/auth.service.ts`)**:
   - Trích xuất cookie `taskflow_refresh` từ request. Tính `tokenHash = SHA256(rawToken)`.
   - Sinh trước một refresh token ngẫu nhiên mới `nextRawToken` và mã băm `nextTokenHash`.
   - Mở database transaction `PrismaService.$transaction`:
     - Tra cứu `RefreshToken` theo `tokenHash` kèm quan hệ `session` và `user`.
     - *Khẳng định bảo mật cơ chế phát hiện Replay Attack*: Nếu `token.revokedAt != null` hoặc `token.session.revokedAt != null` (dấu hiệu refresh token cũ bị dùng lại), hệ thống lập tức thu hồi toàn bộ phiên làm việc bằng cách gọi `transaction.authSession.update({ where: { id: token.sessionId }, data: { revokedAt: now } })` trong `backend/src/auth/auth.service.ts`.
     - *Kiểm tra hết hạn phiên tuyệt đối*: Nếu `session.expiresAt <= now`, từ chối làm mới.
     - *Xoay vòng nguyên tử*: Cập nhật thu hồi token cũ `refreshToken.updateMany({ where: { id: token.id, revokedAt: null }, data: { revokedAt: now } })`. Nếu số lượng cập nhật khác 1 (xung đột tranh chấp), hủy toàn bộ phiên.
     - Tạo bản ghi token mới `refreshToken.create({ data: { sessionId: token.sessionId, tokenHash: nextTokenHash } })`.
   - Sinh Access Token mới (thời hạn 15 phút) và trả về kèm cookie `taskflow_refresh` mới.

### 1.3. Sơ đồ tuần tự (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng / Trình duyệt
    participant AuthCtrl as AuthController
    participant AuthSvc as AuthService
    participant DB as PostgreSQL (Prisma)

    %% Đăng nhập
    Note over User, DB: Giai đoạn 1: Đăng nhập & Khởi tạo phiên
    User->>AuthCtrl: POST /auth/login { email, password }
    AuthCtrl->>AuthSvc: login(dto)
    AuthSvc->>DB: user.findUnique({ email })
    AuthSvc->>AuthSvc: argon2.verify(passwordHash, password)
    AuthSvc->>DB: $transaction: create AuthSession (30d) & RefreshToken (SHA-256)
    AuthSvc->>AuthSvc: jwtService.signAsync (TTL 15m)
    AuthSvc-->>AuthCtrl: AuthResult
    AuthCtrl-->>User: 200 OK + Set-Cookie: taskflow_refresh (HttpOnly) + { accessToken }

    %% Làm mới token
    Note over User, DB: Giai đoạn 2: Xoay vòng Refresh Token (Token Rotation)
    User->>AuthCtrl: POST /auth/refresh (Cookie: taskflow_refresh)
    AuthCtrl->>AuthSvc: refresh(rawToken)
    AuthSvc->>AuthSvc: tokenHash = SHA256(rawToken)
    AuthSvc->>DB: $transaction: findUnique(tokenHash)
    alt Token hợp lệ & Phiên chưa hết hạn 30 ngày
        AuthSvc->>DB: update token cũ (revokedAt = now)
        AuthSvc->>DB: create token mới (nextTokenHash)
        AuthSvc->>AuthSvc: jwtService.signAsync (Access Token mới)
        AuthSvc-->>AuthCtrl: AuthResult mới
        AuthCtrl-->>User: 200 OK + Set-Cookie mới + { accessToken mới }
    else Phát hiện Replay Attack (Token cũ đã bị thu hồi)
        AuthSvc->>DB: update AuthSession (revokedAt = now) -> Thu hồi cả phiên!
        AuthSvc-->>AuthCtrl: throw UnauthorizedException
        AuthCtrl-->>User: 401 Unauthorized (Yêu cầu đăng nhập lại)
    end
```

### 1.4. Nhánh lỗi (Error Branches)
- `401 Unauthorized`: Mật khẩu sai, tài khoản không tồn tại, refresh token bị thiếu, token đã hết hạn 30 ngày hoặc token đã bị thu hồi (Replay attack).
- `409 Conflict`: Khi đăng ký tài khoản mới với email đã tồn tại trong database (`P2002` Prisma unique constraint).
- `400 Bad Request`: Dữ liệu đầu vào không thỏa mãn validation (email sai định dạng, mật khẩu đăng ký ngắn dưới 12 ký tự).

### 1.5. Tác dụng phụ (Side Effects)
- Ghi bản ghi vào bảng `auth_sessions` và `refresh_tokens`.
- Đặt hoặc làm mới cookie `taskflow_refresh` trên trình duyệt.
- Thu hồi phiên ngay lập tức khi phát hiện token cũ bị dùng lại.

---

## 2. Luồng Quản lý Công việc & Kích hoạt Thông báo (Task Lifecycle & Notifications)

Luồng xử lý việc tạo mới, gán người thực hiện, cập nhật trạng thái công việc và tự động phát sinh các thông báo in-app tương ứng cho các thành viên liên quan.

### 2.1. Điểm vào (Entry Points)
- **Tạo công việc**: `POST /projects/:projectId/tasks` $\rightarrow$ `TaskController.create` (`backend/src/tasks/task.controller.ts`)
- **Cập nhật công việc**: `PATCH /projects/:projectId/tasks/:taskId` $\rightarrow$ `TaskController.update` (`backend/src/tasks/task.controller.ts`)

### 2.2. Các bước thực thi theo hàm/file thật
1. **Tạo Task (`TaskService.create` trong `backend/src/tasks/task.service.ts`)**:
   - Kiểm tra quyền: Gọi `ProjectAccessService.requireEditor(projectId, userId)`. Viewer bị từ chối với lỗi 403.
   - Ràng buộc phân cấp: Nếu có `parentTaskId`, truy vấn `prisma.task.findFirst` kiểm tra task cha tồn tại trong cùng dự án, chưa bị xóa mềm (`deletedAt = null`) và không phải là một sub-task (`parentTask.parentTaskId === null`).
   - Kiểm tra người được giao: Nếu có `assigneeId`, kiểm tra người đó đã tham gia dự án qua `prisma.projectMember.findUnique`.
   - Tạo task: Lưu bản ghi vào bảng `tasks` qua `prisma.task.create`.
   - Kích hoạt thông báo: Nếu `assigneeId` khác người tạo (`assigneeId !== userId`), gọi `NotificationService.createNotification` với loại `TASK_ASSIGNED`. Bản ghi `notifications` được tạo trong database.
2. **Cập nhật Task (`TaskService.update` trong `backend/src/tasks/task.service.ts`)**:
   - Kiểm tra quyền ghi của người gọi qua `ProjectAccessService.requireEditor`.
   - Kiểm tra tính bất biến: Không cho phép đổi task cha (`parentTaskId`).
   - Thực thi cập nhật: `prisma.task.updateMany({ where: { id: taskId, projectId, deletedAt: null }, data: ... })`.
   - Kích hoạt thông báo:
     - Nếu đổi sang `assigneeId` mới khác người thực hiện thao tác: Kích hoạt thông báo `TASK_ASSIGNED` cho người mới.
     - Nếu đổi `status`: Thu thập danh sách người nhận gồm người được giao (`assigneeId`) và người tạo task (`createdById`) (loại trừ chính người đang thao tác). Gọi `NotificationService.createNotification` với loại `TASK_STATUS_CHANGED`.

### 2.3. Sơ đồ tuần tự (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Member as Thành viên (Owner/Member)
    participant TaskCtrl as TaskController
    participant AccessSvc as ProjectAccessService
    participant TaskSvc as TaskService
    participant NotifSvc as NotificationService
    participant DB as PostgreSQL (Prisma)

    Member->>TaskCtrl: PATCH /projects/:id/tasks/:taskId { status: "DONE" }
    TaskCtrl->>TaskSvc: update(projectId, taskId, userId, dto)
    TaskSvc->>AccessSvc: requireEditor(projectId, userId)
    AccessSvc->>DB: projectMember.findUnique({ projectId, userId })
    AccessSvc-->>TaskSvc: Membership verified
    
    TaskSvc->>DB: task.updateMany({ where: { id, projectId, deletedAt: null }, data })
    
    opt Có thay đổi trạng thái và người nhận != người sửa
        TaskSvc->>NotifSvc: createNotification({ type: TASK_STATUS_CHANGED, recipientIds })
        NotifSvc->>DB: notification.create({ userId, actorId, type, title, message })
    end
    
    TaskSvc-->>TaskCtrl: Task updated
    TaskCtrl-->>Member: 200 OK + Updated Task JSON
```

### 2.4. Nhánh lỗi (Error Branches)
- `401 Unauthorized`: Thiếu hoặc access token JWT không hợp lệ.
- `403 Forbidden`: Người xem cố ghi hoặc dự án đã lưu trữ.
- `404 Not Found`: Người gọi không thuộc dự án, hoặc task không tồn tại hay đã bị xóa mềm.
- `400 Bad Request`: Task cha không hợp lệ (thuộc dự án khác hoặc là sub-task cấp 2), hoặc người được giao không phải thành viên dự án.

### 2.5. Tác dụng phụ (Side Effects)
- Cập nhật dòng dữ liệu tương ứng trong bảng `tasks`.
- Tự động chèn bản ghi mới vào bảng `notifications` cho các thành viên liên quan.

---

## 3. Tải lên tệp đính kèm qua URL ký trước

1. `POST /projects/:projectId/tasks/:taskId/attachments` nhận `{ fileName, contentType, sizeBytes }`. Backend yêu cầu quyền ghi trên dự án đang hoạt động, kiểm tra MIME allowlist và giới hạn 10 MiB, tạo metadata chờ tải và trả `{ attachment, uploadUrl, expiresInSeconds }`.
2. Trình duyệt gửi `PUT` trực tiếp tới `uploadUrl` với nội dung tệp và header `Content-Type` đã khai báo. URL có hiệu lực 5 phút.
3. Trình duyệt gọi `POST /projects/:projectId/tasks/:taskId/attachments/:attachmentId/complete` với ID nhận từ bước 1. Backend tìm metadata đang chờ của chính người tải, gọi `HeadObject` và so sánh kích thước, MIME với metadata. Khi khớp, backend cập nhật `uploadedAt` để tệp xuất hiện trong danh sách và có thể tải xuống.

```mermaid
sequenceDiagram
    actor Browser as Trình duyệt
    participant API as NestJS
    participant DB as PostgreSQL
    participant S3 as S3 / SeaweedFS

    Browser->>API: POST attachments với metadata
    API->>DB: Tạo metadata chờ tải
    API-->>Browser: attachment.id và URL PUT ký trước
    Browser->>S3: PUT tệp
    S3-->>Browser: Xác nhận tải lên
    Browser->>API: POST attachments/:attachmentId/complete
    API->>DB: Đọc metadata chờ của người tải
    API->>S3: HeadObject
    S3-->>API: Kích thước và Content-Type
    alt Metadata khớp
        API->>DB: Cập nhật uploadedAt
        API-->>Browser: 201 và metadata đã xác nhận
    else Metadata không khớp
        API->>S3: Xóa object
        API->>DB: Xóa metadata chờ
        API-->>Browser: 400 Bad Request
    end
```

Tệp chưa có trên S3 trả `409 Conflict` nếu S3 báo `404`. Metadata chờ không tồn tại hoặc thuộc người tải khác trả `404 Not Found`. Người xem chỉ có quyền đọc. [Module cộng tác](../modules/collaboration.md) · [Tham chiếu API](../api/reference.md)

---

## 4. Luồng Tích hợp & Triển khai Liên tục (CI $\rightarrow$ CD $\rightarrow$ SSM Release)

Chu trình phát hành tự động hóa khép kín: từ kiểm thử mã nguồn, quét lỗ hổng bảo mật, đóng gói container đến kích hoạt triển khai lên máy chủ EC2 mà không lưu trữ static credential trên GitHub Actions.

### 4.1. Điểm vào (Entry Points)
- **CI Trigger**: Sự kiện tạo Pull Request hoặc Push code lên bất kỳ nhánh nào (`.github/workflows/ci.yml`).
- **CD Trigger**: Sự kiện Push (hoặc Merge PR) vào nhánh `main` sau khi toàn bộ job CI đã vượt qua (`.github/workflows/cd.yml`).

### 4.2. Các bước thực thi theo hàm/file thật
1. **Kiểm thử & Quét an ninh CI (`.github/workflows/ci.yml`)**:
   - Job `test`: Chạy `npm run lint` (`oxlint`), `npm run typecheck` (`tsc`), và `npm test` (`jest`).
   - Job `e2e`: Khởi chạy service container PostgreSQL, áp dụng migration `prisma migrate deploy`, chạy bộ kiểm thử tích hợp `npm run test:e2e`.
   - Job `image`: Xây dựng Docker image bằng multi-stage build; quét lỗ hổng container bằng công cụ Aqua Security Trivy. Chặn pipeline nếu phát hiện lỗ hổng nghiêm trọng (CRITICAL) đã có bản vá.
2. **Xác thực AWS bằng OIDC & Đẩy Image (`.github/workflows/cd.yml`)**:
   - Sử dụng action `aws-actions/configure-aws-credentials` đóng vai trò IAM OIDC Role (`role-to-assume`), không sử dụng access key tĩnh.
   - Đăng nhập vào Amazon ECR qua `aws-actions/amazon-ecr-login`.
   - Build và gắn tag image theo Git commit SHA và `latest`, sau đó đẩy lên ECR Repository riêng tư.
3. **Kích hoạt Triển khai qua AWS SSM (`.github/workflows/cd.yml` $\rightarrow$ `deploy/deploy-release.sh`)**:
   - GitHub Actions gọi lệnh `aws ssm send-command` với document `AWS-RunShellScript` tới Instance ID của máy chủ EC2 production.
   - Kịch bản triển khai [`deploy/deploy-release.sh`](../../deploy/deploy-release.sh) được thực thi trên máy chủ EC2:
     - Đọc các tham số bảo mật từ AWS SSM Parameter Store (`SecureString`: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `S3_BUCKET`...) và ghi vào tệp `.env.production`.
     - Đăng nhập vào Amazon ECR sử dụng Instance Profile IAM của chính EC2.
     - Kéo bản build image mới nhất từ ECR về máy chủ.
     - Áp dụng migration cơ sở dữ liệu production bằng cách chạy container tạm thời: `docker run ... npx prisma migrate deploy`.
     - Tái khởi động dịch vụ qua Docker Compose: `docker compose -f deploy/compose.production.yaml up -d --remove-orphans api`.
     - Xác thực trạng thái ứng dụng: Gửi request `curl -f http://127.0.0.1:3000/health/ready` kiểm tra kết nối database và `curl http://127.0.0.1:3000/version` đối chiếu Git SHA.

### 4.3. Sơ đồ tuần tự (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Lập trình viên
    participant GH as GitHub Actions (CI/CD)
    participant AWS_OIDC as AWS IAM (OIDC Trust)
    participant ECR as Amazon ECR
    participant SSM as AWS Systems Manager
    participant EC2 as Máy chủ EC2 Production
    participant DB as PostgreSQL (EBS Volume)

    Dev->>GH: Push commit lên nhánh main
    
    %% CI Phase
    Note over GH: 1. Giai đoạn CI: Lint, Typecheck, Jest Test, E2E & Trivy Scan
    GH->>GH: npm run lint && npm run typecheck && npm test
    GH->>GH: docker build & trivy scan
    
    %% CD Phase
    Note over GH, ECR: 2. Giai đoạn CD: Đẩy Image qua OIDC
    GH->>AWS_OIDC: Request assume role via OIDC token
    AWS_OIDC-->>GH: Temporary AWS Credentials
    GH->>ECR: docker push <image>:<git-sha>
    
    %% SSM Phase
    Note over GH, DB: 3. Giai đoạn Release: SSM Run Command trên EC2
    GH->>SSM: aws ssm send-command (Chạy deploy-release.sh)
    SSM->>EC2: Kích hoạt thực thi deploy-release.sh
    EC2->>SSM: Đọc secrets Parameter Store (SecureString)
    EC2->>ECR: docker pull <image>:<git-sha>
    EC2->>DB: docker run: prisma migrate deploy (Áp dụng migration mới)
    EC2->>EC2: docker compose up -d (Khởi động container API mới)
    EC2->>EC2: curl http://127.0.0.1:3000/health/ready (Health Check)
    EC2-->>SSM: Triển khai hoàn tất (Exit code 0)
    SSM-->>GH: Command Success
    GH-->>Dev: Pipeline thành công, Release hoàn tất
```

### 4.4. Nhánh lỗi (Error Branches)
- Thất bại kiểm thử hoặc quét lỗ hổng Trivy: Pipeline CI dừng ngay lập tức, không kích hoạt CD.
- Lỗi xác thực OIDC: Sai repository subject claim hoặc IAM role cấu hình sai trust policy $\rightarrow$ CD dừng.
- Migration Database thất bại: Lệnh `prisma migrate deploy` trả về lỗi $\rightarrow$ Kịch bản dừng lại, giữ nguyên container API phiên bản cũ đang chạy, không làm gián đoạn hệ thống.
- Health Check thất bại: API container không khởi động được hoặc kết nối DB thất bại $\rightarrow$ Kịch bản trả về exit code 1, SSM đánh dấu lệnh thất bại và ghi nhận vào log.

### 4.5. Tác dụng phụ (Side Effects)
- Lưu image mới trong Amazon ECR Repository (tự động áp dụng lifecycle policy giữ 10 bản mới nhất).
- Cập nhật database schema lên phiên bản migration mới nhất.
- Thay thế tiến trình backend container trên máy chủ EC2 với phiên bản Git SHA mới.
- Ghi nhật ký triển khai trong lịch sử AWS Systems Manager Run Command.

---

## 5. Tài liệu Liên quan

- [Mục lục Tài liệu](../README.md)
- [Tổng quan Sản phẩm](../overview/product-overview.md)
- [Thiết kế Kiến trúc Hệ thống](system-design.md)
- [Thiết kế Cơ sở Dữ liệu](database.md)
- [Quyết định Kiến trúc (ADR)](decisions.md)
- [Vấn đề Tồn đọng & Điểm lệch Kỹ thuật](../project/known-issues.md)
- [Các mốc đã hoàn thành](../project/roadmap.md)
- [Hướng dẫn Triển khai Production](../../deploy/README.md)
- [Hạ tầng AWS bằng Terraform](../../infra/terraform/README.md)
