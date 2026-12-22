# Dữ liệu mẫu TaskFlow

[taskflow.sql](taskflow.sql) là bản sao PostgreSQL 16 ở dạng văn bản. Bản sao có cấu trúc, khóa, chỉ mục, 6 bản ghi lịch sử migration và 1.150 bản ghi mẫu. Các khối `COPY ... FROM stdin` chứa dữ liệu.

| Bảng | Số bản ghi |
|---|---:|
| users | 30 |
| projects | 10 |
| project_members | 80 |
| tasks | 300 (gồm 100 việc con) |
| task_comments | 500 |
| attachments | 30 |
| notifications | 200 |
| auth_sessions, refresh_tokens | 0 |

Thư mục [attachments/](attachments/) lưu nội dung 30 tệp tương ứng với siêu dữ liệu trong bảng `attachments`. Dùng [verify.sql](verify.sql) để đối chiếu 11 chỉ tiêu sau khi nạp bản sao.

- [Hướng dẫn khôi phục và đăng nhập](../docs/database/Huong-dan.md)
- [Thiết kế và sơ đồ ERD](../docs/database/Thiet-ke-CSDL.md)
- [Sinh dữ liệu mới](../docs/database/Sinh-du-lieu.md)
- [Báo cáo thử nghiệm](../docs/testing/Bao-cao.md) và [kết quả chi tiết](../docs/testing/Ket-qua.md)
