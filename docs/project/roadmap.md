# Các mốc đã hoàn thành của TaskFlow

## Thông báo công việc sắp đến hạn

`TaskDueSchedulerService` chạy mỗi 30 phút và tìm các công việc chưa hoàn tất có hạn chót trong 24 giờ tới. Hệ thống gửi thông báo `TASK_DUE_SOON` cho người được giao hoặc người tạo và tránh gửi trùng cho cùng người nhận và công việc trong vòng 24 giờ. [Module thông báo](../modules/notifications.md)

## Tài khoản và hồ sơ

- `PATCH /auth/profile` cho phép người dùng cập nhật tên hiển thị.
- `POST /auth/change-password` xác minh mật khẩu hiện tại, băm mật khẩu mới bằng Argon2id và thu hồi các phiên đăng nhập khác. [Module xác thực](../modules/auth.md)

## Frontend production và HTTPS

Caddy phục vụ bản build React trên EC2 qua HTTPS và chuyển tiếp các request `/api/*` tới NestJS. Backend và frontend được phát hành qua hai workflow GitHub Actions. [Tổng kết triển khai](../operations/production-retrospective.md)

## Giới hạn tần suất và tài liệu API

NestJS giới hạn tần suất yêu cầu ở các tuyến đăng ký, đăng nhập và đổi mật khẩu. Swagger/OpenAPI có tại `/api-docs` khi truy cập trực tiếp NestJS. [Tham chiếu API](../api/reference.md)
