# ACTVN E-Voting

Ứng dụng mẫu cho đồ án bầu cử điện tử. Luồng trình diễn gồm tạo cuộc bầu cử, lập danh sách ứng viên và cử tri, bỏ phiếu, đối soát, kiểm đếm và công bố kết quả. Ban tổ chức gửi yêu cầu và giám sát viên phê duyệt các bước khóa cấu hình, kiểm đếm và công bố.

Bản này dành cho trình diễn với dữ liệu giả lập.

## Bắt đầu

Đọc [Hướng dẫn chạy và trình diễn](Huongdan.md) để cấu hình `.env`, nạp dữ liệu mẫu và thử quy trình với bốn vai trò. Docker Compose chạy giao diện ở cổng `8080`. Khi phát triển trực tiếp với Vite, giao diện chạy ở cổng `5173`.

## Cấu trúc dự án

- `apps/web` — giao diện React và Vite.
- `apps/api` — API Express và kiểm thử Vitest.
- `prisma` — lược đồ và ràng buộc PostgreSQL.
- `scripts` — nạp dữ liệu mẫu, sao lưu và kiểm thử quy trình.
- `contracts` — hợp đồng neo mã băm chạy độc lập với bản demo.
- `docs` — tài liệu thiết kế của đồ án.

## Kiểm thử

- Chạy `npm test` trong `apps/api` sau khi cài gói và chạy `npm run db:generate`.
- Khi API chạy ở cổng `4000` và đã nạp dữ liệu mẫu, chạy `node scripts/smoke-election.mjs` từ thư mục `App`. Lệnh tạo một cuộc bầu cử thử nghiệm có mã bắt đầu bằng `SMOKE-`.

Tham khảo [thiết kế kiến trúc](docs/ARCHITECTURE.md) và [kế hoạch kiểm thử](docs/TEST_PLAN.md).
