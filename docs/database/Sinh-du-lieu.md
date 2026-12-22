# Sinh dữ liệu mẫu TaskFlow

TaskFlow đã có sẵn mã sinh dữ liệu trong `backend/prisma/`. Thư mục `seed/` của phần 03 cung cấp hai bản sao để người chấm đối chiếu.

| Bản sao trong phần 03 | Tệp chạy trong mã nguồn chính |
|---|---|
| `seed/seed.ts` | `backend/prisma/seed.ts` |
| `seed/schema.prisma` | `backend/prisma/schema.prisma` |

Dùng các bản sao để đọc và đối chiếu. Chương trình thực thi trong backend vì cần Prisma Client, thư viện npm và `tsconfig.seed.json` của dự án. Không cần chép đè tệp vào mã nguồn.

## Sinh mới

Sau khi [chuẩn bị môi trường](Huong-dan.md), mở terminal ở gốc dự án TaskFlow và chạy các lệnh sau trên CSDL demo trống. Nếu đã cài đặt, bỏ qua lệnh đầu tiên.

```bash
bash scripts/demo.sh install
bash scripts/demo.sh seed
bash scripts/demo.sh verify
```

Trên CSDL trống, `bash scripts/demo.sh seed` lấy cấu trúc và lịch sử migration từ [taskflow.sql](../../database/taskflow.sql), bỏ qua các khối `COPY` của chín bảng nghiệp vụ. Sau đó script chạy `npm run db:seed` trong backend rồi kiểm tra dữ liệu. Kết quả gồm 30 tài khoản, 10 dự án, 80 quan hệ thành viên, 300 công việc (100 việc con), 500 bình luận, 30 tệp và 200 thông báo giao việc. Chạy lại trên bộ mẫu giữ các hàng cũ và ghi lại tệp đính kèm.

## Khôi phục bản dùng để kiểm thử

Nếu muốn đối chiếu đúng thời điểm của dữ liệu trong báo cáo, dùng `bash scripts/demo.sh restore` thay cho lệnh seed trên CSDL trống. Xem [hướng dẫn chung](Huong-dan.md) để chạy ứng dụng và kiểm tra API.
