# Hướng dẫn chạy và trình diễn ACTVN E-Voting

## 1. Chuẩn bị cấu hình

Mở PowerShell trong thư mục `App`, nơi có `docker-compose.yml`. Nếu đang ở `PTTKHT`, chạy `Set-Location .\App`. Nếu chưa có `.env`, tạo tệp từ mẫu.

```powershell
if (-not (Test-Path .\.env)) { Copy-Item .\.env.example .\.env }
```

Với cơ sở dữ liệu mới, thay các giá trị mẫu trong `.env` bằng chuỗi ngẫu nhiên riêng cho từng biến.

- `POSTGRES_PASSWORD` — dùng chữ và số để có thể đưa trực tiếp vào chuỗi kết nối.
- `SESSION_SECRET` — ít nhất 32 ký tự. Giữ khóa này để đọc các phiếu đã lưu.
- `BACKUP_ENCRYPTION_KEY` — ít nhất 16 ký tự. Giữ khóa tương ứng với các bản sao lưu đã tạo.

Khi dùng lại cơ sở dữ liệu cũ, khôi phục mật khẩu và các khóa đã dùng với dữ liệu đó.

<details>
<summary>Tạo giá trị ngẫu nhiên bằng PowerShell</summary>

Chạy đoạn sau rồi chép ba dòng kết quả vào `.env`.

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
function New-RandomHex($byteCount) {
    $bytes = New-Object byte[] $byteCount
    $rng.GetBytes($bytes)
    [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}
"POSTGRES_PASSWORD=$(New-RandomHex 16)"
"SESSION_SECRET=$(New-RandomHex 32)"
"BACKUP_ENCRYPTION_KEY=$(New-RandomHex 32)"
$rng.Dispose()
```

</details>

## 2. Khởi động bằng Docker Compose

Mở Docker Desktop. Khi `docker version` hiển thị phần **Server**, chạy các lệnh sau trong `App`.

```powershell
docker compose up -d --build --wait
if ($LASTEXITCODE -ne 0) { throw "Docker Compose chưa khởi động thành công." }
docker compose exec api node /app/scripts/seed-demo.mjs
```

Khi nạp dữ liệu mẫu thành công, mở [localhost:8080](http://localhost:8080).

### Xử lý lỗi khởi động

- **`no configuration file provided`** — chạy `Test-Path .\docker-compose.yml` để kiểm tra thư mục hiện tại. Kết quả cần là `True`. Lệnh khởi động kết thúc ở `--wait`.
- **`db-init` thoát với mã 1** — đọc `docker compose logs --tail 80 db-init postgres`. Nếu gặp `P1000` với volume PostgreSQL đã có dữ liệu, khôi phục `POSTGRES_PASSWORD` cũ trong `.env` rồi chạy lại lệnh khởi động. Giữ volume `pg_data` để bảo toàn dữ liệu.
- **Trang trả về `502`** — chạy `docker compose ps -a` và xem `docker compose logs --tail 80 api web`. Nếu API đang `healthy` nhưng Nginx vẫn báo lỗi kết nối, dựng lại dịch vụ web bằng `docker compose up -d --no-deps --build web` rồi kiểm tra [trạng thái qua Nginx](http://localhost:8080/public/health).
- **`docker version` thiếu phần Server** — khởi động lại Docker Desktop và kiểm tra lại trước khi chạy Compose.

## 3. Trình diễn một cuộc bầu cử

Các tài khoản mẫu dùng mật khẩu chung `Demo@12345`. Đăng xuất trước khi đổi vai trò nếu dùng chung trình duyệt.

| Tài khoản | Vai trò |
| --- | --- |
| `btc_an` | Ban tổ chức |
| `gs_binh` | Giám sát viên |
| `admin` | Quản trị hệ thống |
| `AT180101` | Cử tri mẫu |

### Tạo bản nháp và nhập cử tri

1. Dùng `btc_an` mở **Quản lý cuộc bầu cử → Tạo cuộc bầu cử mới**. Nhập mã duy nhất, ví dụ `BAU-LOP-01`, và tên **Bầu ban cán sự lớp AT18A**. Chọn loại hình, đặt **Mức công bố** là **M0** và chọn khung giờ bao trùm buổi trình diễn.
2. Thêm hạng mục **Lớp trưởng** với 1 ghế và cho phép chọn từ 0 đến 1 ứng viên. Trong **Ứng viên & Hạng mục**, thêm ít nhất một ứng viên vào hạng mục.
3. Lưu nội dung dưới đây thành `cu-tri.csv` ở định dạng UTF-8. Trong **Danh sách cử tri**, chọn cuộc bầu cử, tải tệp lên và bấm **Xác nhận nhập**. Kiểm tra hệ thống đã thêm một cử tri. Nếu dùng Excel, đặt cùng ba cột trên trang tính đầu tiên.

   ```csv
   ma_sv,ho_ten,lop_don_vi
   AT180101,Lê Minh Tuấn,Lớp AT18A
   ```

### Phân công, khóa cấu hình và bỏ phiếu

1. Dùng `admin` mở **Tài khoản & Vai trò → Phân công vai trò theo cuộc bầu cử**. Chọn cuộc bầu cử, tài khoản `gs_binh` và vai trò **Giám sát**. Nhập số quyết định, ví dụ `QD-BAU-01`, rồi bấm **Phân công**.
2. Dùng `btc_an` bấm **Đề nghị khóa cấu hình**. Dùng `gs_binh` mở **Hàng đợi phê duyệt**, duyệt yêu cầu **Khóa cấu hình** và nhập lý do ít nhất 5 ký tự.
3. Dùng `btc_an` bấm **Mở bỏ phiếu**. Dùng `AT180101` mở **Đang diễn ra**, chọn cuộc bầu cử và bấm **Bỏ phiếu ngay**. Chọn ứng viên, xem lại rồi xác nhận nộp phiếu. Dùng **Kiểm tra biên nhận** để xác nhận hòm phiếu đã ghi nhận phiếu.

### Đối soát, kiểm đếm và công bố

1. Dùng `btc_an` bấm **Đóng bỏ phiếu** rồi mở **Kiểm đếm**. Với lượt trình diễn trên, số chứng thực đã cấp và số phiếu đã nhận đều phải là 1.
2. Dùng `btc_an` bấm **Đề nghị kiểm đếm**. Dùng `gs_binh` xem đối soát rồi duyệt **Kiểm đếm phiếu** trong **Hàng đợi phê duyệt**. Ban tổ chức và giám sát viên có thể xem kết quả sơ bộ.
3. Dùng `btc_an` bấm **Đề nghị công bố kết quả**. Dùng `gs_binh` duyệt yêu cầu. Sau khi công bố, cử tri có thể xem và tải CSV trong **Kết quả**.
4. Mở **Nhật ký kiểm toán**, chọn cuộc bầu cử và bấm **Kiểm tra toàn vẹn chuỗi băm**.

## 4. Chạy trực tiếp để phát triển

Cần Node.js 22 và PostgreSQL 15 trở lên. Tạo cơ sở dữ liệu rỗng `actvn_evoting` và đặt `DATABASE_URL` trong `.env` theo tài khoản PostgreSQL trên máy.

```dotenv
DATABASE_URL=postgresql://postgres:MAT_KHAU@localhost:5432/actvn_evoting?schema=core
```

Từ `App`, chạy API trong một cửa sổ PowerShell.

```powershell
Set-Location .\apps\api
npm ci
npm run db:generate
npm run db:setup
npm run build
npm run db:seed
npm run dev
```

Mở cửa sổ PowerShell khác tại `App` và chạy giao diện.

```powershell
Set-Location .\apps\web
npm ci
npm run dev
```

Mở [localhost:5173](http://localhost:5173). Nếu dùng tính năng sao lưu khi chạy trực tiếp, cài `pg_dump` cùng phiên bản chính với máy chủ hoặc mới hơn và thêm vào PATH, hoặc đặt đường dẫn đến chương trình qua `PG_DUMP_PATH`.

## 5. Sao lưu

Dùng `admin` mở **Cấu hình & Sao lưu → Tạo sao lưu ngay** rồi tải tệp `.dump.enc`. Để giải mã, chạy lệnh sau trong `App` với Node.js 22 và khóa `BACKUP_ENCRYPTION_KEY` tương ứng trong `.env`.

```powershell
node --env-file=.env scripts/decrypt-backup.mjs .\ten-ban-sao.dump.enc .\ban-sao.dump
```

Dùng `pg_restore` để kiểm tra bản sao trên một cơ sở dữ liệu thử nghiệm riêng.
