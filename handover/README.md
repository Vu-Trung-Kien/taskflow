# TaskFlow · 03 — Dataset và dữ liệu

Bộ bàn giao gồm dữ liệu mô phỏng, thiết kế PostgreSQL, mã sinh dữ liệu và kết quả kiểm thử. Mã nguồn ứng dụng được bàn giao riêng.

| Tài liệu | Nội dung |
|---|---|
| [Hướng dẫn](Huong-dan.md) | Chuẩn bị mã nguồn, khôi phục dữ liệu, đăng nhập và chạy thử |
| [Cơ sở dữ liệu](01-database/) | [taskflow.sql](01-database/taskflow.sql) chứa cấu trúc và 1.150 bản ghi mẫu. Thư mục [attachments](01-database/attachments/) chứa 30 tệp đính kèm. |
| [Thiết kế cơ sở dữ liệu](02-design/Thiet-ke-CSDL.md) | Sơ đồ ERD, từ điển cột, khóa và chỉ mục của chín bảng |
| [Sinh dữ liệu](03-seed/README.md) | Vị trí mã sinh, cách tạo mới và đối chiếu bộ mẫu |
| [Báo cáo thử nghiệm](04-tests/Bao-cao.md) | Phương pháp, nhận xét, giới hạn và hướng dẫn tái hiện |
| [Kết quả chi tiết](04-tests/Ket-qua.md) | Biểu đồ, 16 ca API, 64 ca tự động và 11 chỉ tiêu SQL |

Để chạy bản ZIP, đặt thư mục mã nguồn `taskflow` cạnh thư mục phần 03 hoặc đặt biến `TASKFLOW_SRC` trỏ tới gốc dự án. Xem [hướng dẫn cài đặt](Huong-dan.md) trước khi chạy. Giữ riêng thông tin đăng nhập.
