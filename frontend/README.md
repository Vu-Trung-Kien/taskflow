# TaskFlow Frontend

Frontend MVP được xây dựng bằng React, TypeScript và Vite. Giao diện sử dụng
backend API để đăng nhập, quản lý dự án/thành viên, task/sub-task, bình luận,
tệp đính kèm, thông báo trong ứng dụng, dashboard và xuất CSV. Frontend
production được phục vụ qua HTTPS bằng Caddy.

## Phát triển local

1. Khởi chạy API và các dịch vụ phụ thuộc theo hướng dẫn trong
   [README dự án](../README.md).
2. Từ thư mục `frontend/`, cài đặt dependency và chạy Vite:

   ```bash
   npm ci
   npm run dev
   ```

3. Mở URL Vite hiển thị trong terminal. Dev server proxy các route `/auth`,
   `/projects`, `/notifications`, `/health` và `/version` đến `http://localhost:3000`, giữ cookie
   refresh cùng origin.

Chỉ đặt `VITE_API_BASE_URL` khi API có thể truy cập qua route cùng origin phù
hợp.

## Xác thực và tích hợp triển khai

- Frontend giữ access token trong bộ nhớ; thời hạn access token là **15 phút**.
- Refresh token được backend quản lý trong cookie HttpOnly và xoay vòng sau
  mỗi lần sử dụng thành công. Phiên đăng nhập hết hạn tuyệt đối sau **30 ngày**;
  refresh không gia hạn giới hạn này.
- Trong production, bản build dùng `VITE_API_BASE_URL=/api`. Caddy phục vụ frontend và chuyển tiếp các tuyến API trên cùng origin. Caddy đổi đường dẫn cookie làm mới phiên thành `/api/auth`. [Quy trình phát hành](../docs/operations/deployment.md)
- Bytes tệp được tải trực tiếp từ trình duyệt lên presigned S3-compatible URL.
  Cấu hình bucket CORS cho origin frontend, method `PUT` và header
  `Content-Type` đã ký. Backend là nơi thực thi giới hạn kích thước **10 MiB**,
  MIME allowlist và thời hạn presigned URL **5 phút**.
- Mã giao diện tích hợp luồng attachment; việc xác minh end-to-end cần chạy
  upload, complete, download và delete trên SeaweedFS hoặc Amazon S3 thực tế.

## Kiểm tra

```bash
npm test
npm run build
```

## Tài liệu liên quan

- [Mục lục tài liệu](../docs/README.md)
- [Thiết kế kỹ thuật](../docs/architecture/system-design.md)
- [Chức năng và luồng nghiệp vụ](../docs/overview/product-overview.md)
- [Yêu cầu sản phẩm](../docs/overview/requirements.md)
