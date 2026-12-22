# Báo cáo thử nghiệm TaskFlow

## Phạm vi và phương pháp

Đánh giá khả năng tái tạo dữ liệu, kiểm soát quyền và tính nhất quán giữa PostgreSQL, API và tệp xuất. Môi trường Linux dùng Node.js 24, PostgreSQL 16, Prisma 7, SeaweedFS và Vite. Kết quả đã lưu được đo trên mã nguồn phiên bản 41b15a4 kèm bộ sinh dữ liệu mẫu. Toàn bộ dữ liệu là giả lập.

| Nhóm | Đạt | Lỗi | Bỏ qua |
|---|---:|---:|---:|
| Backend Jest | 39 | 0 | 0 |
| Backend E2E | 13 | 0 | 0 |
| Frontend Vitest | 12 | 0 | 0 |
| API trên bản phục hồi | 16 | 0 | 0 |

Ba nhóm đầu có 64 ca. Nhóm thứ tư chạy riêng qua Vite và API với cơ sở dữ liệu khôi phục từ bản sao. [Bảng kết quả](Ket-qua.md) có biểu đồ và chi tiết từng ca. 11 chỉ tiêu SQL được ghi riêng trong [database.csv](data/database.csv). Thời gian từng ca chỉ dùng tham khảo cho lần chạy cục bộ.

## Kết quả quan sát

- **Phục hồi.** Dựng lại bản sao trên volume mới, xác nhận 30 người dùng, 10 dự án, 80 quan hệ thành viên, 300 việc gồm 100 việc con, 500 bình luận, 30 tệp và 200 thông báo giao việc. Cả 10 dự án có chủ sở hữu. Không có người nhận việc ngoài nhóm được phép. Chạy lại seed giữ nguyên số bản ghi. Cả 30 tệp khớp khi đọc lại.
- **Quyền truy cập.** Khách nhận 401. Ba vai trò đăng nhập thành công. Thành viên đổi tên dự án và người xem tạo việc đều nhận 403 đúng kỳ vọng. Tham số trạng thái sai nhận 400.
- **Đối chiếu dữ liệu.** Dự án Cổng sinh viên có 8 thành viên, 50 bình luận, 3 tệp. API thống kê trả về 29 việc đang hiển thị, khớp danh sách và 29 dòng CSV sau khi loại việc xóa mềm. Tệp tải qua URL ký trước khớp nội dung mẫu.
- **Giới hạn.** Các kết quả chỉ phản ánh kịch bản đã chạy. Chưa đánh giá tải đồng thời, hiệu năng trên AWS hoặc toàn bộ thao tác giao diện trên nhiều trình duyệt.

## Đối chiếu kết quả với kỳ vọng

Biểu đồ trong [phần tổng hợp](Ket-qua.md) so sánh số ca đạt của bốn nhóm. Nhóm kiểm thử đơn vị có nhiều ca nhất. Một ca E2E có thể kiểm tra nhiều bước, nên số ca không phản ánh độ bao phủ mã nguồn.

Bảng [16 kịch bản API](Ket-qua.md#api) ghi mã HTTP, kỳ vọng và giá trị thực tế. Với dự án **Cổng sinh viên**, API-10 và API-16 cùng cho 29 công việc. API-11 xác nhận 7 việc hoàn tất, tương ứng 24,1% số việc đang hiển thị. Một trong 30 bản ghi đã xóa mềm nên không được tính.

## Minh chứng và tái hiện

[input.json](data/input.json) lưu phương thức, đường dẫn, vai trò, body và kỳ vọng. [output.json](data/output.json) lưu mã HTTP, giá trị đối chiếu và thời gian. Ghép hai tệp theo id. [tasks.csv](data/tasks.csv) là tệp xuất thực của API-16. Không lưu mật khẩu, cookie, token hoặc URL ký trước. Sau khi khởi động API và giao diện theo [hướng dẫn](../database/Huong-dan.md), chạy `bash scripts/demo.sh check` tại gốc dự án. Có thể chạy [bộ yêu cầu Postman](data/TaskFlow.postman_collection.json) theo thứ tự.

[automated.json](data/automated.json) lưu tên ca, tệp nguồn, thời gian và trạng thái của Jest/Vitest. Mở tệp nguồn tương ứng trong backend hoặc frontend để xem đầu vào, mock và phép so sánh gốc. Thời gian trong bảng kết quả là mili giây. Chạy lại sau khi install bằng các lệnh sau.

```bash
# Trong backend
npm test -- --runInBand --json --outputFile=unit.json
# Chỉ chạy E2E với DATABASE_URL của DB kiểm thử riêng đã áp dụng migration
npm run test:e2e -- --runInBand --json --outputFile=e2e.json
# Trong frontend
npm test -- --reporter=json --outputFile=ui.json
```

Để tái hiện E2E, tạo DB trống tên taskflow_test trên PostgreSQL 16, đặt DATABASE_URL trỏ đến DB đó và chạy npm run db:migrate:deploy -- --config prisma7.config.ts từ backend trước khi chạy Jest. Các ca E2E tự tạo và dọn dữ liệu. Không dùng DB bàn giao cho nhóm này.
