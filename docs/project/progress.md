# Báo cáo tiến độ và Lộ trình hoàn thiện TaskFlow

Tài liệu này ghi nhận toàn bộ quá trình phát triển dự án **TaskFlow**, tổng hợp kết quả của các giai đoạn đã qua, hiện trạng hệ thống và danh sách chi tiết các hạng mục cần hoàn thiện.

---

## 1. Tổng quan các mốc đã thực hiện

### Tuần 1 (11/10/2026 – 17/10/2026): Khởi tạo backend, CI/CD và hạ tầng AWS
- **Backend:**
  - Khởi tạo backend NestJS với TypeScript, Prisma ORM 7 và PostgreSQL 16.
  - Thiết lập Docker Compose cho môi trường phát triển local (PostgreSQL, SeaweedFS S3 emulator, MailHog).
  - Triển khai xác thực người dùng bằng JWT (access token 15 phút) và refresh token xoay vòng; database chỉ lưu SHA-256 hash. Mỗi phiên đăng nhập có giới hạn tuyệt đối 30 ngày; logout hoặc phát hiện replay thu hồi phiên (`AuthSession`, `RefreshToken`). Mật khẩu băm bằng Argon2id.
  - Phân quyền theo dự án (RBAC): `OWNER`, `MEMBER`, `VIEWER`.
  - CRUD dự án, quản lý thành viên, chuyển quyền Owner, archive và khôi phục dự án.
  - CRUD task và sub-task một cấp với trạng thái (`TODO`, `IN_PROGRESS`, `DONE`, `BLOCKED`), mức ưu tiên (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), hạn hoàn thành, người được giao và soft-delete/khôi phục (`deleted_at`).
  - Health checks: `/health/live` (tiến trình hoạt động) và `/health/ready` (kết nối PostgreSQL thành công); endpoint `/version` trả về Git SHA và thời gian build.
- **Hạ tầng AWS bằng Terraform:**
  - Tạo 26 tài nguyên: VPC mặc định, Subnet, Security Group (mở port 80/443), EC2 `t3.small` Amazon Linux 2023, EBS gp3 mã hóa cho PostgreSQL data (20 GiB), ECR repository, IAM role OIDC cho GitHub Actions, S3 buckets (attachments và backups).
- **CI/CD Pipeline (GitHub Actions):**
  - Workflow CI gồm ba job độc lập: `test`, `e2e` trên PostgreSQL container và `image` để build Docker multi-stage, quét image bằng Aqua Security Trivy.
  - Workflow CD dùng OIDC để xác thực với AWS mà không lưu credential tĩnh; build và đẩy image lên ECR, sau đó triển khai lên EC2 qua AWS Systems Manager (SSM) Run Command.
  - Secret runtime production được lưu trong AWS SSM Parameter Store dưới dạng `SecureString`.

### Tuần 2 (18/10/2026 – 24/10/2026): Cộng tác trên task
- **Bình luận:**
  - Bổ sung bảng `task_comments` (giới hạn 5.000 ký tự).
  - Quyền truy cập: Thành viên dự án được xem; Owner và Member được tạo; tác giả có quyền sửa/xóa bình luận của mình; Owner có thể quản lý bình luận của mọi thành viên.
- **Tệp đính kèm qua S3:**
  - Bổ sung bảng `attachments`, lưu metadata trong PostgreSQL và nội dung tệp trong bucket S3 riêng tư.
  - Luồng upload/download bằng presigned URL: kích thước tối đa 10 MiB, MIME type được kiểm tra theo allowlist cấu hình và URL hết hạn sau 5 phút. Object key dùng UUID ngẫu nhiên theo prefix riêng của dự án/công việc.
  - Xác nhận upload thành công qua S3 `HeadObject` trước khi kích hoạt tệp đính kèm.
  - Cấu hình SeaweedFS cho môi trường local và S3 bucket mã hóa AES256 cho production.

### Tuần 3 (25/10/2026 – 31/10/2026): Frontend MVP, dashboard và báo cáo CSV
- Xây dựng frontend bằng React 19, TypeScript và Vite, gồm:
  - Trang đăng nhập và đăng ký.
  - Danh sách dự án, tạo dự án, archive và khôi phục dự án.
  - Workspace dự án:
    - Quản lý thành viên: thêm theo email và thay đổi vai trò Owner/Member/Viewer.
    - Quản lý task: xem, lọc theo trạng thái/mức ưu tiên, tạo, sửa, giao người thực hiện, đặt hạn hoàn thành và soft-delete.
    - Quản lý sub-task: tạo và đánh dấu hoàn thành công việc con một cấp.
    - Quản lý bình luận: xem, tạo, sửa và xóa theo quyền.
    - Quản lý tệp đính kèm: tải trực tiếp lên S3 qua presigned URL, tải xuống và xóa.
- Tự động quản lý access token trong bộ nhớ và refresh token qua HttpOnly cookie với cùng origin (Vite dev proxy).
- **Dashboard Thống kê (Backend & Frontend):**
  - Backend cung cấp `GET /projects/:projectId/metrics` với tổng số task, phân bố trạng thái và mức ưu tiên, task quá hạn/sắp đến hạn trong 7 ngày, tỷ lệ hoàn thành, khối lượng theo thành viên và tổng số bình luận/tệp đính kèm.
  - Frontend hiển thị dashboard với thẻ chỉ số, tỷ lệ hoàn thành, phân bố trạng thái/mức ưu tiên có thể dùng để lọc nhanh và bảng khối lượng công việc theo thành viên.
- **Xuất Báo cáo CSV (Backend & Frontend):**
  - Backend cung cấp `GET /projects/:projectId/tasks/export`, xuất danh sách công việc thành CSV theo RFC 4180 kèm UTF-8 BOM (`\uFEFF`) để phần mềm bảng tính nhận diện tiếng Việt.
  - Frontend cung cấp thao tác xuất và tải file `.csv` từ danh sách công việc hoặc dashboard.
---

## 2. Ma trận Trạng thái Hệ thống

| Hạng mục | Trạng thái hiện tại | Môi trường xác minh |
|---|---|---|
| Xác thực & Quản lý phiên JWT/Refresh token | Hoàn tất | Local & EC2 Production |
| CRUD Dự án & Phân quyền RBAC | Hoàn tất | Local & EC2 Production |
| CRUD Task & Sub-task (1 cấp), Soft-delete | Hoàn tất | Local & EC2 Production |
| Bình luận và tệp đính kèm (API) | Hoàn tất mã nguồn & E2E API; cần xác minh riêng upload/download S3 qua trình duyệt trên production | Local & CI Pipeline |
| Dashboard Thống kê (Metrics API & UI) | Hoàn tất | Local & CI Pipeline |
| Xuất dữ liệu CSV (CSV Export API & Download UI) | Hoàn tất | Local & CI Pipeline |
| Hệ thống thông báo In-app (API & Bell Dropdown) | Hoàn tất | Local & CI Pipeline |
| Tiến trình quét tự động thông báo TASK_DUE_SOON (@nestjs/schedule) | Hoàn tất | Local & Unit Tests |
| Rate Limiting endpoint xác thực (@nestjs/throttler) | Hoàn tất | Local & Unit Tests |
| Đổi mật khẩu chủ động (POST /auth/change-password) | Hoàn tất | Local & Unit Tests |
| Quản lý hồ sơ người dùng (PATCH /auth/profile & UI Settings) | Hoàn tất | Local & Unit Tests |
| Frontend MVP (React 19 + TypeScript + Vite) | Đã phát hành | EC2 qua Caddy |
| Hạ tầng AWS Terraform cơ sở (EC2, S3, EBS, ECR, IAM OIDC) | Đã triển khai | AWS Account (`ap-southeast-1`) |
| Pipeline CI/CD (GitHub Actions OIDC -> ECR -> SSM) | Đã kích hoạt | GitHub Actions |
| Reverse proxy Caddy & HTTPS công khai | Đã triển khai | EC2 Production |
| Tự động sao lưu PostgreSQL lên S3 & Diễn tập khôi phục | **Chưa triển khai** | Cần thiết lập |
| Giám sát hệ thống (Prometheus, Grafana, CloudWatch Alerts) | **Chưa triển khai** | Cần thiết lập |
| Dịch vụ Email (SES / MailHog) | **Chưa triển khai** | Cần thiết lập |
| Công việc lặp định kỳ (Recurring Tasks) | **Chưa triển khai** | Cần thiết lập |
| Feature Flags & Quản trị hệ thống | **Chưa triển khai** | Cần thiết lập |

---

## 3. Hạng mục tiếp theo

Xem [lộ trình phát triển](roadmap.md) để theo dõi các công việc còn lại và [tổng kết production](../operations/production-retrospective.md) để xem quá trình phát hành trên AWS.
