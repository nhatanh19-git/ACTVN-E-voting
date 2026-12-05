# Hướng dẫn tạo buổi bầu cử và kiểm phiếu

## 1. Khởi động ứng dụng

Dùng dữ liệu giả lập. Bản này phục vụ đồ án và trình diễn quy trình bầu cử.

### Chạy bằng Docker Compose

1. Mở Docker Desktop và chờ Linux Engine chạy. Trong PowerShell, dùng `docker version` để kiểm tra có cả phần **Client** và **Server**. Sau đó mở PowerShell ở thư mục dự án. Nếu chưa có `.env`, chạy `Copy-Item .env.example .env`.
2. Điền `POSTGRES_PASSWORD`, `SESSION_SECRET` và `BACKUP_ENCRYPTION_KEY` trong `.env`. Dùng mật khẩu PostgreSQL dạng chữ và số khi chạy theo ví dụ này. `SESSION_SECRET` cần tối thiểu 32 ký tự, khóa sao lưu cần tối thiểu 16 ký tự. Giữ lại cùng khóa phiên để hệ thống đọc được phiếu đã lưu.
3. Chạy các lệnh sau. Dịch vụ `db-init` tạo bảng và áp dụng các ràng buộc trước khi API khởi động.

   ```powershell
   docker compose up -d --build --wait
   if ($LASTEXITCODE -ne 0) { throw "Docker Compose chưa khởi động thành công." }
   docker compose exec api node /app/scripts/seed-demo.mjs
   ```

4. Mở `http://localhost:8080`. Nếu trang không tải được dữ liệu, kiểm tra bằng `docker compose logs db-init api web` và mở `http://localhost:8080/public/health`.

Nếu bản dựng báo `error reading from server: EOF` rồi `docker version` báo thiếu `dockerDesktopLinuxEngine`, mở Docker Desktop và chọn **Troubleshoot → Restart Docker Desktop**. Khi `docker version` hiển thị phần **Server**, chạy lại lệnh ở bước 3. Nếu Engine tiếp tục dừng trong lúc dựng, kiểm tra nhật ký Docker Desktop trước khi thử lại. [Hướng dẫn chẩn đoán Docker Desktop](https://docs.docker.com/desktop/troubleshoot-and-support/troubleshoot/)

### Chạy trực tiếp trên máy

Cần Node.js 22 và PostgreSQL 15 trở lên. Tạo cơ sở dữ liệu rỗng `actvn_evoting` và đặt `DATABASE_URL` trong `.env` theo tài khoản PostgreSQL trên máy. URL mẫu theo định dạng `postgresql://postgres:MAT_KHAU@localhost:5432/actvn_evoting?schema=core`. Nếu dùng nút sao lưu, đặt `pg_dump` cùng phiên bản với máy chủ hoặc mới hơn trong PATH. Có thể đặt `PG_DUMP_PATH` bằng đường dẫn tuyệt đối đến chương trình.

Chạy API từ thư mục dự án.

```powershell
cd apps/api
npm ci
npm run db:generate
npm run db:setup
npm run build
npm run db:seed
npm run dev
```

Mở PowerShell khác ở thư mục dự án để chạy giao diện.

```powershell
cd apps/web
npm ci
npm run dev
```

Mở `http://localhost:5173`. Dùng cùng địa chỉ này suốt buổi để trình duyệt giữ phiên và biên nhận.

## 2. Tài khoản trình diễn

Mật khẩu chung của dữ liệu mẫu là `Demo@12345`.

- `btc_an` — Ban tổ chức
- `gs_binh` — Giám sát viên
- `admin` — Quản trị hệ thống
- `AT180101` — Cử tri mẫu đã có hồ sơ

Mỗi vai trò có thể dùng một hồ sơ trình duyệt riêng. Nếu dùng chung trình duyệt, đăng xuất trước khi đổi tài khoản.

## 3. Tạo bản nháp và chuẩn bị phiếu

1. Đăng nhập `btc_an`. Mở **Quản lý cuộc bầu cử**, bấm **Tạo cuộc bầu cử mới**.
2. Đặt mã duy nhất, ví dụ `BAU-LOP-01`, và tên có dấu, ví dụ **Bầu ban cán sự lớp AT18A**. Chọn loại hình, giờ mở và giờ đóng theo giờ máy đang dùng. Để thử ngay, chọn giờ mở là hiện tại hoặc sớm hơn vài phút và giờ đóng sau đó ít nhất một giờ. Chọn **M0** cho ví dụ này.
3. Trong bản nháp, bấm **Thêm hạng mục**. Tạo **Lớp trưởng** với 1 ghế, tối thiểu 0 và tối đa 1 lựa chọn. Có thể thêm hạng mục **Lớp phó** để thử kiểm đếm nhiều hạng mục.
4. Mở **Ứng viên & Hạng mục**. Chọn đúng cuộc bầu cử và hạng mục, rồi thêm ít nhất một ứng viên cho mỗi hạng mục. Có thể để trống mã sinh viên nếu mục đích là trình diễn với ứng viên giả lập.
5. Tạo tệp `cu-tri.csv` ở định dạng **CSV UTF-8**, với nội dung sau.

   ```csv
   ma_sv,ho_ten,lop_don_vi
   AT180101,Lê Minh Tuấn,Lớp AT18A
   ```

   Với Excel, có thể dùng tệp `.xlsx` có cùng ba cột trên trang tính đầu tiên. Định dạng cột mã sinh viên là văn bản nếu mã có số 0 ở đầu.

6. Mở **Danh sách cử tri**, chọn đúng cuộc bầu cử, tải CSV lên và bấm **Xác nhận nhập**. Kiểm tra có một cử tri được thêm. Mã sinh viên trong CSV phải có hồ sơ hoạt động. Nếu cần thêm cử tri, dùng `admin` để tạo tài khoản và gắn tài khoản vào hồ sơ trong **Tài khoản & Vai trò → Hồ sơ sinh viên, khoa và lớp** rồi thêm mã đó vào CSV.

## 4. Phân công, khóa cấu hình và bỏ phiếu

1. Đăng nhập `admin`, mở **Tài khoản & Vai trò**. Trong **Phân công vai trò theo cuộc bầu cử**, chọn mã vừa tạo, tài khoản `gs_binh`, vai trò **Giám sát** và số quyết định, ví dụ `QD-BAU-01`. Bấm **Phân công**.
2. Đăng nhập `btc_an`, chọn cuộc bầu cử rồi bấm **Đề nghị khóa cấu hình** và xác nhận.
3. Đăng nhập `gs_binh`, mở **Hàng đợi phê duyệt**. Tìm yêu cầu **Khóa cấu hình** theo mã cuộc bầu cử. Bấm **Phê duyệt**, nhập lý do từ 5 ký tự và xác nhận. Nếu bản nháp đổi sau khi gửi yêu cầu, Ban tổ chức cần gửi lại yêu cầu theo cấu hình mới.
4. Đăng nhập `btc_an`, tải lại trang nếu cần. Bấm **Mở bỏ phiếu**. Hệ thống nhận phiếu khi cuộc bầu cử đã mở và đang trong khung giờ đã đặt.
5. Đăng nhập `AT180101`, mở **Đang diễn ra**, chọn cuộc bầu cử và bấm **Bỏ phiếu ngay**. Chọn ứng viên hoặc để trống hạng mục, bấm **Xem lại phiếu → Nộp phiếu chính thức → Xác nhận nộp phiếu**.
6. Trên trang **Biên nhận**, bấm **Kiểm tra biên nhận** để đối chiếu với hòm phiếu hoặc **Tải biên nhận (.json)** để lưu. Nếu mất kết nối lúc gửi, dùng **Gửi lại phiếu** trong cùng tab để gửi lại nội dung đã xác nhận.

## 5. Kiểm đếm và công bố

1. Đăng nhập `btc_an`, chọn đúng cuộc bầu cử và bấm **Đóng bỏ phiếu**. Sau khi đóng, hệ thống dừng nhận phiếu mới.
2. Mở **Kiểm đếm** và chọn mã cuộc bầu cử. Kiểm tra chứng thực đã cấp, phiếu đã nhận, chênh lệch và gốc Merkle. Với ví dụ một cử tri đã nộp thành công, hai số đếm đều là 1.
3. Bấm **Đề nghị kiểm đếm**. `gs_binh` mở **Kiểm đếm** để xem đối soát, sau đó mở **Hàng đợi phê duyệt** và duyệt yêu cầu **Kiểm đếm phiếu**. Lý do duyệt có thể ghi rõ chênh lệch nếu có. Nếu số phiếu lớn hơn số chứng thực, cần đối soát lại dữ liệu trước khi kiểm đếm.
4. Mở **Kết quả** bằng tài khoản Ban tổ chức hoặc Giám sát để xem bản sơ bộ theo từng hạng mục. Ứng viên có phiếu được xếp theo số phiếu và số ghế. Ứng viên đồng phiếu tại ranh giới trúng cử được đánh dấu để xử lý theo quy chế. Phiếu trắng và phiếu không hợp lệ xuất hiện ở dòng thống kê của hạng mục.
5. `btc_an` mở **Kiểm đếm** và bấm **Đề nghị công bố kết quả**. `gs_binh` duyệt yêu cầu **Công bố kết quả**. Sau đó cử tri có thể mở **Kết quả**, chọn mã cuộc bầu cử và xem tên ứng viên, số phiếu, tỷ lệ và mã băm. Bấm **Tải kết quả CSV** để lưu bảng kết quả.
6. Mở **Nhật ký kiểm toán**, chọn cuộc bầu cử và bấm **Kiểm tra toàn vẹn chuỗi băm**. Nhật ký lưu các lần mở, đóng phiếu, yêu cầu phê duyệt và quyết định tương ứng.

## 6. Sao lưu và kiểm thử lại

Quản trị viên có thể mở **Cấu hình & Sao lưu**, bấm **Tạo sao lưu ngay** rồi tải tệp `.dump.enc`. Để giải mã tệp tải từ giao diện, chạy lệnh sau ở thư mục dự án trên máy có Node.js 22 và `.env` chứa khóa sao lưu tương ứng.

```powershell
node --env-file=.env scripts/decrypt-backup.mjs .\ten-ban-sao.dump.enc .\ban-sao.dump
```

Tệp kết quả dùng với `pg_restore`. Chỉ phục hồi vào một cơ sở dữ liệu thử nghiệm riêng khi kiểm tra bản sao.

Có thể kiểm thử quy trình API trên cơ sở dữ liệu đã nạp mẫu bằng `node scripts/smoke-election.mjs`. Lệnh tạo một cuộc bầu cử kiểm thử với mã `SMOKE-...` và kiểm tra kết quả sau công bố.

## Phạm vi học thuật

Bản demo dùng chứng thực HMAC và mã hóa AES-GCM khi lưu phiếu mới trên máy chủ. Chức năng công bố hiển thị tổng hợp theo hạng mục trên toàn cuộc bầu cử. Các tham số M1–M3 được lưu để tương thích với dữ liệu dự án. Chữ ký mù chuẩn, mã hóa đầu cuối, kiểm đếm ngưỡng và tích hợp neo blockchain nằm ngoài luồng demo. Dùng dữ liệu giả lập cho mọi lượt chạy thử.

