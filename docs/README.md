# Tài liệu Kỹ thuật TaskFlow

Chào mừng bạn đến với bộ tài liệu kỹ thuật của dự án **TaskFlow**. Tài liệu được tổ chức theo từng chủ đề chuyên môn nhằm phục vụ việc tìm hiểu, phát triển, kiểm thử và vận hành hệ thống.

---

## 1. Trạng thái Hệ thống


---

## 2. Danh mục Tài liệu theo Chủ đề

```text
docs/
├── README.md                      # [Mục lục trung tâm]
├── overview/                      # [Tổng quan sản phẩm & Yêu cầu]
├── architecture/                  # [Thiết kế kiến trúc, DB & An toàn thông tin]
├── database/                      # [Thiết kế chi tiết, khôi phục và sinh dữ liệu mẫu]
├── testing/                       # [Kịch bản, dữ liệu vào ra và kết quả kiểm thử]
├── modules/                       # [Đặc tả kỹ thuật từng module nghiệp vụ]
├── api/                           # [Đặc tả REST API endpoints & DTOs]
├── development/                   # [Hướng dẫn chạy local & Quy chuẩn kiểm thử]
├── operations/                    # [Quy trình release, CI/CD & Hạ tầng AWS]
└── project/                       # [Lộ trình phát triển & Vấn đề tồn đọng]
```

### 2.1. Tổng quan & Yêu cầu (`overview/`)
- [**Tổng quan Sản phẩm**](overview/product-overview.md): Mục tiêu, tầm nhìn sản phẩm, đối tượng người dùng (personas) và các tính năng cốt lõi.
- [**Yêu cầu Hệ thống**](overview/requirements.md): Yêu cầu chức năng (FR), yêu cầu phi chức năng (NFR), các quy ước chuẩn hóa (JWT 15m, file ≤ 10MB...) và phạm vi MVP.

### 2.2. Kiến trúc Hệ thống (`architecture/`)
- [**Thiết kế Kiến trúc Tổng thể**](architecture/system-design.md): Sơ đồ tầng hệ thống, tương tác giữa Client - API - Database - Object Storage, luồng dữ liệu và quyết định kỹ thuật cốt lõi.
- [**Thiết kế Cơ sở Dữ liệu**](architecture/database.md): Mô hình ERD, định nghĩa bảng, quan hệ khóa ngoại, index hiệu năng và cascade rules (PostgreSQL 16 & Prisma 7).
- [**Đặc tả Các Luồng Hoạt động Trọng yếu**](architecture/flows.md): Chi tiết 4 luồng cốt lõi (Auth rotation, Task & Notifications, Presigned S3 upload, CI/CD SSM release) kèm Sequence Diagram Mermaid.
- [**Sơ đồ Luồng Điều hướng UI/UX**](architecture/ui-ux-navigation-flow.md): Sơ đồ luồng người dùng (User Journey Flow), cấu trúc màn hình, quan hệ Route ↔ Component và ma trận phân quyền RBAC.
- [**Quyết định Kiến trúc (ADR)**](architecture/decisions.md): Ghi nhận các quyết định kiến trúc then chốt (ADR-001: Frontend Production Caddy; ADR-002: Đơn máy chủ EC2 + Postgres trên EBS gp3).
- [**Kiến trúc An toàn Thông tin**](architecture/security.md): Băm Argon2id, SHA-256 hash refresh token, chống replay attack, presigned URL policy và quản lý secret qua AWS SSM.

### 2.3. Chi tiết Module Nghiệp vụ (`modules/`)
- [**Module Xác thực & Phiên**](modules/auth.md): Đăng ký, đăng nhập, xoay vòng Refresh token SHA-256, thu hồi phiên do replay attack và thời hạn tuyệt đối 30 ngày.
- [**Module Dự án & Phân quyền**](modules/projects.md): Vòng đời dự án, phân quyền RBAC (`OWNER`, `MEMBER`, `VIEWER`), chuyển quyền sở hữu nguyên tử và Dashboard metrics.
- [**Module Công việc**](modules/tasks.md): Quản lý task, sub-task 1 cấp, soft-delete, và xuất CSV UTF-8 kèm BOM.
- [**Module Cộng tác & Đính kèm Tệp**](modules/collaboration.md): Bình luận công việc và luồng upload/download tệp đính kèm qua S3 Presigned URL + xác nhận HeadObject.
- [**Module Thông báo In-app**](modules/notifications.md): Kích hoạt thông báo theo sự kiện, API đọc/đánh dấu đã đọc và giao diện chuông trên frontend.
- [**Module Giám sát Trạng thái & Phiên bản**](modules/health-and-telemetry.md): Probe liveness, readiness kiểm tra kết nối database và endpoint metadata Git SHA / build time.

### 2.4. Giao diện Lập trình Ứng dụng (`api/`)
- [**Đặc tả REST API**](api/reference.md): Bảng danh mục toàn bộ API endpoints (method, path, quyền, input, output, mã lỗi HTTP) đối chiếu từ controller thật.

### 2.5. Phát triển & Kiểm thử (`development/`)
- [**Hướng dẫn Môi trường Local**](development/local-setup.md): Khởi chạy Docker Compose (PostgreSQL, SeaweedFS, MailHog), Prisma migrations và Vite dev proxy.
- [**Quy chuẩn Kiểm thử & Code Quality**](development/testing-guide.md): Kiểm thử Jest unit/e2e backend, Vitest frontend, Oxlint và TypeScript typecheck.
- [**Quy ước Lập trình & Checklists**](development/conventions.md): Quy ước TypeScript strict, validation DTO, checklist thêm tính năng mới và checklist PR có migration (mô hình Expand/Contract).

#### Dữ liệu và kết quả thực nghiệm

- [Khôi phục dữ liệu và chạy demo](database/Huong-dan.md) · [Sinh dữ liệu mẫu](database/Sinh-du-lieu.md)
- [Thiết kế PostgreSQL và ERD](database/Thiet-ke-CSDL.md) · [Bản sao CSDL](../database/README.md)
- [Báo cáo kiểm thử](testing/Bao-cao.md) · [Bảng kết quả và biểu đồ](testing/Ket-qua.md)

### 2.6. Vận hành & Hạ tầng (`operations/`)
- [**Quy trình Triển khai Production**](operations/deployment.md): Phát hành backend và frontend qua GitHub Actions, AWS Systems Manager và Caddy, kèm các bước kiểm tra và khôi phục.
- [**Từ môi trường local đến production**](operations/production-retrospective.md): Bài tổng kết lần đưa TaskFlow lên AWS, cách xử lý sự cố và xác minh bản phát hành.
- [**Tổng quan Hạ tầng AWS**](operations/aws-infrastructure.md): Tổng hợp các tài nguyên Terraform (VPC, EC2 t3.small, EBS mã hóa, S3 attachments/backups, ECR, IAM OIDC, Parameter Store).
- [Hướng dẫn Triển khai Chi tiết](../deploy/README.md): Quy trình SSM Run Command và các tham số Parameter Store production.
- [Thiết lập Hạ tầng AWS bằng Terraform](../infra/terraform/README.md): Cấu hình mã nguồn Terraform cho production.
- [Khởi tạo Terraform State Bootstrap](../infra/bootstrap/README.md): Khởi tạo S3 bucket cho Terraform state. Production dùng S3 lockfile.

### 2.7. Quản lý Dự án (`project/`)
- [**Báo cáo Tiến độ & Lịch sử Phát triển**](project/progress.md): Chi tiết các mốc phát triển theo tuần, ma trận trạng thái hệ thống và lộ trình hoàn thiện.
- [**Các mốc đã hoàn thành**](project/roadmap.md): Thông báo sắp đến hạn, cập nhật tài khoản, triển khai HTTPS và tài liệu API.
- [**Vấn đề Tồn đọng & Điểm lệch Kỹ thuật**](project/known-issues.md): Bảng đối chiếu các điểm lệch giữa mã nguồn, migration và tài liệu; các hạng mục tối ưu hóa mã nguồn.

---

## 3. Lộ trình Đọc Tài liệu theo Vai trò

- **Dành cho Developer mới gia nhập**:
  1. Bắt đầu với [README gốc](../README.md) để hiểu nhanh cách khởi chạy dự án.
  2. Đọc [Tổng quan Sản phẩm](overview/product-overview.md) và [Yêu cầu Hệ thống](overview/requirements.md).
  3. Tìm hiểu [Thiết kế Kiến trúc](architecture/system-design.md) và [Cơ sở Dữ liệu](architecture/database.md).
- **Dành cho Kỹ sư DevOps / Vận hành**:
  1. Đọc [tổng kết triển khai](operations/production-retrospective.md) để nắm hiện trạng production.
  2. Đọc [Hướng dẫn Triển khai](../deploy/README.md) và [Terraform Infrastructure](../infra/terraform/README.md).
  3. Xem xét các yêu cầu bảo mật trong [Kiến trúc bảo mật](architecture/security.md).
- **Dành cho Product Owner / QA**:
  1. Xem [Yêu cầu Hệ thống](overview/requirements.md) để nắm phạm vi chức năng và tiêu chí nghiệm thu.
  2. Xem [các mốc đã hoàn thành](project/roadmap.md).
