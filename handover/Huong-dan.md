# TaskFlow • 03 — Dataset và dữ liệu

Bộ thực hành dành cho PostgreSQL 16 và SeaweedFS. Bản nộp dùng 100% dữ liệu giả lập tiếng Việt. Dự án không thu thập bộ dữ liệu bên ngoài. Hai cách dựng dữ liệu bên dưới dùng chung cấu trúc của sáu migration trong mã nguồn.

## 1. Chuẩn bị phần 03 và mã nguồn riêng

Có thể đọc thiết kế, dữ liệu và kết quả kiểm thử ngay trong phần 03. Để chạy ứng dụng, khôi phục tệp hoặc sinh dữ liệu, cần bản mã nguồn chính đã bàn giao riêng. Trong ZIP, xem liên kết đến đúng phiên bản ở cuối `03-seed/README.md`.

**Nếu dùng Git**, mở terminal trong thư mục `handover/` của dự án. Script tự nhận ra mã nguồn ở thư mục cha.

**Nếu dùng ZIP**, giải nén và đặt hai thư mục cạnh nhau như sau. Mở terminal trong thư mục chứa `demo.sh`.

```text
Ban-giao/
├── taskflow/                  (mã nguồn chính)
│   ├── backend/
│   └── frontend/
└── 03 - Dataset và dữ liệu/   (nội dung giải nén)
    ├── 03-seed/
    └── demo.sh
```

Nếu thư mục mã nguồn có tên khác hoặc nằm ở vị trí khác, chạy lệnh sau trong mỗi terminal, thay đường dẫn ví dụ bằng thư mục chứa cả backend và frontend.

```bash
export TASKFLOW_SRC="/duong/dan/toi/taskflow"
```

Dùng Linux, macOS hoặc WSL với Bash, Node.js 24, npm, Docker Compose v2, OpenSSL, awk và kết nối tải gói npm cùng hai image Docker.

Nếu được cấp **access.private**, đặt tệp cạnh `demo.sh` trước lệnh đầu tiên. Khi chưa có `.env` và thiếu tệp này, chương trình tạo mật khẩu mới. Chỉ dùng trên máy thực hành. Không đưa tệp này hoặc `.env` lên Git, Drive công khai hay vào ZIP. Không dùng tài khoản AWS.

```bash
bash demo.sh install
bash demo.sh restore
bash demo.sh verify
```

Lệnh install dùng hai lockfile trong thư mục mã nguồn chính để cài phụ thuộc, tạo Prisma Client 7 và build NestJS. Lệnh restore tạo hai dịch vụ riêng, nạp toàn bộ SQL vào CSDL trống, đổi mật khẩu tài khoản mẫu theo cấu hình cục bộ và ghi lại 30 đối tượng S3. Mỗi tệp được đọc lại và đối chiếu từng byte. Lệnh verify in 11 dòng theo thứ tự chỉ tiêu, kỳ vọng, thực tế, kết quả. Tất cả phải kết thúc bằng `t` trước khi thay đổi dữ liệu.

**Nếu chỉ cần khôi phục PostgreSQL**, dùng `psql` của PostgreSQL 16 đã cập nhật trên một CSDL trống. Từ thư mục phần 03, thay tên tài khoản và CSDL trong ví dụ bằng thông tin trên máy của bạn.

```bash
psql -X -v ON_ERROR_STOP=1 --single-transaction -U taskflow -d taskflow_demo -f 01-database/taskflow.sql
psql -X -v ON_ERROR_STOP=1 -U taskflow -d taskflow_demo -f verify.sql
```

Dữ liệu nằm ngay sau các dòng `COPY ... FROM stdin` trong bản sao. Không cần chạy seed để có 1.150 bản ghi. Nếu cần đăng nhập và tải tệp qua ứng dụng, hãy chọn `bash demo.sh restore` ngay từ đầu để thiết lập cả mật khẩu và kho tệp.

**Muốn tự sinh dữ liệu từ đầu?** Sau install, chọn `bash demo.sh seed` thay cho restore trên CSDL trống. Lệnh này chỉ nạp cấu trúc và lịch sử migration từ cùng tệp `taskflow.sql`, sau đó chạy `npm run db:seed` trong backend. Mã ở `backend/prisma/seed.ts`, cấu hình biên dịch ở `backend/tsconfig.seed.json`. Mã dùng Prisma, Argon2 và AWS SDK trỏ tới SeaweedFS cục bộ. UUID ổn định giữ các liên kết. Toàn bộ bản ghi được tạo trong một giao dịch. Chạy lại seed trên bộ mẫu giữ các hàng hiện có và ghi lại 30 tệp mẫu. Không dùng seed để hoàn tác sửa đổi.

Để thử cả hai cách, dừng dịch vụ và chạy `bash demo.sh stop`, sau đó đặt `export COMPOSE_PROJECT_NAME=taskflow03second` trong terminal trước khi chạy cách còn lại. Docker sẽ dùng bộ volume khác. Giữ cùng tên project khi thao tác với bộ volume đã chọn. Không cần xóa dữ liệu cũ.

## 2. Đăng nhập và đối chiếu

| Dịch vụ | Thông tin truy cập |
|---|---|
| Quản trị PostgreSQL | 127.0.0.1, cổng 55432, DB taskflow_demo, user taskflow, mật khẩu POSTGRES_PASSWORD |
| SeaweedFS | 127.0.0.1, cổng 58333, bucket taskflow-demo |
| Tài khoản ứng dụng | owner@example.test, member@example.test, viewer@example.test dùng DEMO_PASSWORD |
| Cấu hình riêng | Hai giá trị nằm trong access.private nếu đã cấp, hoặc trong .env được tạo tại máy sau lần chạy đầu |

Mở hai terminal ở thư mục này. Chạy `bash demo.sh api` ở terminal thứ nhất và `bash demo.sh ui` ở terminal thứ hai. Đợi NestJS khởi động trên cổng 3000 rồi mở http://127.0.0.1:5173 trên cùng máy. Dùng Chrome hoặc Firefox. Vite chuyển tiếp các yêu cầu API. Tránh mở cổng ra Internet.

Ở terminal thứ ba chạy `bash demo.sh check`. Lệnh kiểm tra 16 ca và ghi kết quả mới vào `results/`. So sánh với `04-tests/` theo mã API. Chạy trên bản mẫu nguyên trạng. Nếu gặp HTTP 429, chờ hết cửa sổ giới hạn đăng nhập một phút. Có thể nhập collection vào Postman, điền biến demoPassword ở máy cá nhân rồi chạy cả collection theo thứ tự bằng Runner. Collection kiểm tra mã HTTP. Script check kiểm tra thêm nội dung, kể cả chữ ký tải tệp qua yêu cầu tải thực tế.

Để dừng, nhấn Ctrl+C ở hai terminal rồi chạy `bash demo.sh stop`. Mở lại bằng `bash demo.sh up`, sau đó chạy api và ui. Giữ nguyên .env cho lần khởi động sau. Nếu lỗi khi nạp, xem trạng thái Docker và các cổng, giữ nguyên volume. Nếu SQL đã nạp và dịch vụ lưu trữ vừa sẵn sàng, dùng seed để ghi lại tệp. Restore từ chối CSDL đã có bảng.

## 3. Thành phần và cách khai thác

| Thư mục | Nội dung |
|---|---|
| 01-database | [taskflow.sql](01-database/taskflow.sql) chứa cấu trúc, chỉ mục, ràng buộc, 1.150 bản ghi mẫu và 6 bản ghi lịch sử migration. [attachments/](01-database/attachments/) chứa nội dung của 30 tệp đính kèm. |
| 02-design | [Thiết kế CSDL](02-design/Thiet-ke-CSDL.md), ERD và mô tả chín bảng nghiệp vụ. Bảng kỹ thuật `_prisma_migrations` theo dõi sáu migration. |
| 03-seed | Trong ZIP có seed.ts, schema.prisma và README.md. Script chạy mã trong dự án chính, dùng phụ thuộc và cấu hình của dự án đó. |
| 04-tests | [Báo cáo](04-tests/Bao-cao.md), [bảng kết quả và biểu đồ](04-tests/Ket-qua.md), dữ liệu SQL, JSON, CSV và Postman. |
| tools và tệp gốc | demo.sh, compose.yaml, verify.sql, tools/env.sh và tools/check.mjs dùng để dựng và đánh giá. |

Chọn **Cổng sinh viên** để đối chiếu. Chủ sở hữu xem thành viên và báo cáo, thành viên đọc bình luận, người xem chỉ đọc. Có 30 việc, 1 việc đã xóa mềm nên danh sách mặc định và CSV còn 29. Bảy việc đang hiển thị đã hoàn thành. Có thể bật hiển thị dự án lưu trữ để thấy dự án thứ mười.

Bản phục hồi giữ ngày của lần xuất. Khi sinh mới, hạn được tính từ thời điểm chạy, từ 8 ngày trước đến 21 ngày sau. Số việc trễ hạn và sắp đến hạn có thể thay đổi. Các phiên và refresh token chỉ được tạo khi đăng nhập. Bản sao không chứa tài khoản quản trị cấp cụm, mật khẩu rõ hay phiên đang hoạt động. Docker tạo quản trị viên riêng khi cấp volume mới.

Các tệp dữ liệu và báo cáo là ảnh chụp của lần nghiệm thu. Để cập nhật sau khi sửa schema, tạo CSDL demo mới, áp dụng migration hiện hành, chạy seed rồi xuất lại `01-database/taskflow.sql` bằng `pg_dump --format=plain --no-owner --no-privileges` (giữ định dạng `COPY` mặc định) trước khi đăng nhập. Không xuất CSDL sản xuất.
