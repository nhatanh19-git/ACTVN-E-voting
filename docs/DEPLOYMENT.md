# Hướng dẫn Triển khai & Vận hành (DEPLOYMENT.md)

## 1. Bảo mật Secrets & Biến môi trường
- **Không bao giờ** commit tệp `.env`, chứng chỉ hoặc khóa riêng lên Git (`.gitignore` đã chặn sẵn).
- Sử dụng [.env.example](../.env.example) làm mẫu; thay đổi toàn bộ `POSTGRES_PASSWORD`, `SESSION_SECRET`, `BACKUP_ENCRYPTION_KEY` bằng chuỗi ngẫu nhiên độ dài tối thiểu 32 ký tự trước khi chạy demo.

## 2. Hướng dẫn chạy Local (Môi trường Phát triển)

### Bước 1: Khởi tạo PostgreSQL & Schema
```powershell
# Khởi tạo 4 schema (core, registry, ballotbox, audit) và 6 DB role
psql -U postgres -d actvn_evoting -f prisma/sql/001_schemas_and_roles.sql

# Tạo bảng và enum từ Prisma schema
cd apps/api
npm install
npx prisma generate --schema=../../prisma/schema.prisma
npx prisma db push --schema=../../prisma/schema.prisma

# Kích hoạt trigger bất biến (chặn UPDATE/DELETE trên ballotbox & audit) và CHECK constraints
psql -U postgres -d actvn_evoting -f ../../prisma/sql/002_immutability_and_constraints.sql
```

### Bước 2: Chạy Backend API & Unit Tests
```powershell
cd apps/api
npm test
npm run dev
```
Backend lắng nghe tại `http://localhost:4000`.

### Bước 3: Chạy Frontend Web
```powershell
cd apps/web
npm install
npm run dev
```
Frontend lắng nghe tại `http://localhost:5173` (tự động proxy `/api`, `/cast`, `/public` sang cổng `4000`).

### Bước 4: (Tùy chọn) Chạy Smart Contract Local bằng Hardhat
```powershell
cd contracts
npm install
npm test
npm run node
# Ở terminal khác:
npm run deploy:local
```

## 3. Hướng dẫn Deploy Demo bằng Docker Compose
1. Sao chép `.env.example` thành `.env` và điền mật khẩu/secret demo.
2. Khởi chạy toàn bộ cụm dịch vụ:
   ```powershell
   docker compose up -d --build
   ```
3. Áp dụng bảng Prisma và trigger bất biến (chạy 1 lần khi khởi tạo DB mới):
   ```powershell
   docker compose exec api npx prisma db push --schema=../../prisma/schema.prisma --skip-generate
   Get-Content prisma/sql/002_immutability_and_constraints.sql | docker compose exec -T postgres psql -U postgres -d actvn_evoting
   ```

## 4. Logging & Backup Database
- **Logging**:
  - Container `api` và `web` dùng driver `json-file` có xoay vòng (`max-size: 10m`).
  - Trong [nginx.conf](../apps/web/nginx.conf), đường dẫn `/cast/` được cấu hình `access_log off;` để **không ghi nhận địa chỉ IP** của cử tri khi nộp phiếu.
  - `AuditService` tự động lọc bỏ mọi trường nhạy cảm (`password`, `token`, `choices`, `ciphertext`, `ip`) trước khi ghi vào `audit.audit_logs`.
- **Backup mã hóa**:
  - Sử dụng script [backup-db.sh](../scripts/backup-db.sh) để xuất `pg_dump` và mã hóa trực tiếp bằng `AES-256-CBC` (`*.sql.enc`), không lưu bản sao lưu dạng văn bản thuần.
