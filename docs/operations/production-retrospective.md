# Từ môi trường local đến production: triển khai TaskFlow trên AWS

TaskFlow là ứng dụng quản lý dự án theo nhóm với frontend React, backend NestJS và PostgreSQL. Trong lần đưa hệ thống lên production, mình muốn người dùng có thể truy cập qua HTTPS, đồng thời có một quy trình phát hành lặp lại được từ GitHub. Quá trình triển khai đi từ môi trường local, qua Terraform và GitHub Actions, đến việc xác minh ứng dụng trên tên miền công khai. [Ứng dụng TaskFlow](https://taskflowvutrungkien.duckdns.org)

## 1. Chuẩn bị ứng dụng ở môi trường local

Mình dùng Docker Compose để chạy các dịch vụ phụ thuộc, trong đó PostgreSQL lưu dữ liệu ứng dụng và SeaweedFS giả lập API của S3 cho tệp đính kèm. Các migration Prisma được lưu trong Git để có thể áp dụng cùng một cấu trúc database khi phát triển, kiểm thử và triển khai.

Trước khi làm phần phát hành, mình thiết lập các bước kiểm tra trong GitHub Actions. Frontend chạy test và build. Backend chạy lint, typecheck, unit test và kiểm thử end-to-end với PostgreSQL. Pipeline còn build và quét image API và migrator bằng Trivy. [Thiết lập local](../development/local-setup.md) · [Workflow CI](../../.github/workflows/ci.yml)

## 2. Chuẩn bị hạ tầng AWS bằng Terraform

Mình triển khai ở region Singapore (`ap-southeast-1`). Một EC2 chạy Amazon Linux 2023 phục vụ cả frontend lẫn backend. PostgreSQL lưu dữ liệu trên volume EBS gắn với EC2. ECR lưu các image phát hành, còn S3 lưu tệp đính kèm. Role IAM của GitHub Actions dùng OIDC để nhận quyền AWS tạm thời, đẩy image và gửi lệnh tới EC2 qua Systems Manager. EC2 dùng role riêng để tải image và đọc cấu hình runtime từ Parameter Store.

Một lỗi đầu tiên xảy ra khi Terraform đọc profile yêu cầu MFA. Mình xác thực qua AWS CLI rồi chạy `init`, `plan` và `apply` với thông tin phiên tạm thời. Plan đã lưu giúp giữ đúng các thay đổi đã xem, còn lệnh `apply` vẫn cần một phiên AWS hợp lệ. [Cấu hình Terraform](../../infra/terraform/README.md) · [Cấu hình production](../../deploy/README.md)

## 3. Phát hành backend trước

Khi CI thành công cho commit được push lên `main`, workflow **CD** phát hành hai image backend lên ECR. Image API mang tag là SHA của commit, còn image migration mang tag `<SHA>-migrator`. Khi triển khai thủ công lên EC2, mình chọn SHA có đủ cả hai tag trong ECR.

Script trên EC2 kiểm tra volume EBS, khởi động PostgreSQL và đợi database sẵn sàng. Sau đó script chạy migrator một lần để áp dụng schema trước khi khởi động API. Hai endpoint nội bộ `/health/ready` và `/version` xác nhận API kết nối được database và đang chạy đúng bản cần phát hành. [Workflow CD](../../.github/workflows/cd.yml) · [Script phát hành backend](../../deploy/deploy-release.sh)

## 4. Phát hành frontend và thiết lập HTTPS

Mình đóng gói bản build React cùng Caddy và triển khai frontend bằng một Docker Compose project riêng. Caddy tham gia mạng `taskflow_default` do backend tạo. Trình duyệt tải giao diện và gọi API qua cùng một tên miền. Caddy phục vụ các tuyến React, chuyển tiếp `/api/*` tới NestJS và chỉnh đường dẫn cookie làm mới phiên thành `/api/auth`. CORS của bucket đính kèm được cấu hình theo origin HTTPS của ứng dụng.

Workflow **Release frontend** được chạy thủ công trên `main` sau khi backend sẵn sàng. Workflow kiểm thử và build React, quét image Caddy, đẩy lên ECR rồi triển khai qua SSM bằng digest. Caddy dùng tên miền DuckDNS đã trỏ về EC2 để xin chứng chỉ từ Let's Encrypt. [Workflow frontend](../../.github/workflows/frontend-release.yml) · [Cấu hình Caddy](../../frontend/Caddyfile)

## 5. Các lỗi gặp trong lần triển khai

| Triệu chứng | Cách xác định và xử lý |
| --- | --- |
| Trivy chặn image frontend vì một CVE mức HIGH. | Báo cáo chỉ ra thư viện `golang.org/x/net` nằm trong binary Caddy. Mình build lại Caddy với phiên bản thư viện đã vá. Lần quét cục bộ của image mới trả về 0 phát hiện ở mức HIGH/CRITICAL theo cấu hình workflow. |
| SSM trả về `InvalidInstanceId` dù vẫn thấy một EC2 đang chạy. | CloudTrail cho thấy workflow gửi lệnh tới ID cũ. Truy vấn EC2 xác nhận máy đó đã bị chấm dứt. Mình cập nhật `EC2_INSTANCE_ID` sang máy mới và kiểm tra máy đã online trong Systems Manager. |
| Frontend báo `network taskflow_default not found`. | Máy mới chưa có mạng Docker do backend tạo. Mình chạy CD backend trên chính EC2 đó trước khi phát hành lại frontend. |
| Caddy khởi động nhưng HTTPS chưa sẵn sàng. | Log ACME báo không có bản ghi DNS hợp lệ. Truy vấn công khai sau đó trả về IP nội bộ. Mình cập nhật DuckDNS bằng **Public IPv4** của EC2, kiểm tra lại DNS rồi chạy lại Release frontend. |

## 6. Xác minh sau khi triển khai

Lần phát hành frontend cuối cùng thành công. Workflow kiểm tra tuyến React `/projects` và API readiness qua HTTPS công khai. Khi cần kiểm tra sau một lần phát hành, mình dùng cả hai endpoint sau:

```bash
curl -fsS https://taskflowvutrungkien.duckdns.org/api/health/ready
curl -fsS https://taskflowvutrungkien.duckdns.org/api/version
```

Readiness xác nhận đường đi từ Caddy qua API tới PostgreSQL. Endpoint phiên bản cho biết Git SHA của backend đang chạy. Trong checklist sau phát hành, mình tách riêng hai bước kiểm tra trên trình duyệt. Đăng nhập rồi tải lại trang để kiểm tra phiên. Tải một tệp PDF lên rồi tải xuống để kiểm tra S3. [Quy trình xác minh](deployment.md)

## Bài học

Thứ tự phát hành rất quan trọng. Backend phải sẵn sàng trên đúng EC2 trước khi Caddy có thể chuyển tiếp API, còn DNS công khai phải trỏ đúng IP trước khi Caddy có thể cấp chứng chỉ. Khi có lỗi, mình lần theo từng chặng bằng log GitHub Actions, CloudTrail, kết quả SSM và log Caddy để xác định bước nào đã chạy và bước nào bị chặn. Sau mốc ứng dụng chạy được qua HTTPS, các hạng mục vận hành còn lại gồm sao lưu định kỳ, diễn tập khôi phục và giám sát. [Lộ trình](../project/roadmap.md)
