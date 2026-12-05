# ACTVN E-Voting

Ứng dụng demo học thuật của Học viện Kỹ thuật Mật mã để tạo cuộc bầu cử, quản lý ứng viên và cử tri, bỏ phiếu, đối soát, kiểm đếm và công bố kết quả qua phê duyệt hai bên. Dùng dữ liệu giả lập khi trình diễn.

**[Hướng dẫn cài đặt, tạo buổi bầu cử và kiểm phiếu](Huongdan.md)**

## Cấu trúc dự án

- `apps/web` chứa giao diện React, TypeScript, Vite và Tailwind CSS.
- `apps/api` chứa REST API Express, Prisma và các bài kiểm thử Vitest.
- `prisma` chứa lược đồ PostgreSQL và ràng buộc toàn vẹn.
- `contracts` chứa hợp đồng neo mã băm tùy chọn chạy độc lập.
- `scripts` chứa công cụ nạp dữ liệu mẫu, sao lưu và kiểm thử luồng bầu cử.

## Kiểm thử

Sau khi cài gói và chạy `npm run db:generate` trong `apps/api`, chạy `npm test` ở đó để kiểm tra nghiệp vụ. Chạy `npm run build` trong từng thư mục `apps/api` và `apps/web` để tạo bản build. Khi API và PostgreSQL đang chạy với dữ liệu mẫu, dùng `node scripts/smoke-election.mjs` ở thư mục dự án để kiểm tra luồng từ bản nháp đến công bố.

Các tài liệu trong [docs](docs/) mô tả kiến trúc và kế hoạch kiểm thử ban đầu. Hành vi có thể thao tác trên bản demo được ghi trong [Huongdan.md](Huongdan.md).
