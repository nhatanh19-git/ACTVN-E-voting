# Kiến trúc Hệ thống ACTVN E-Voting (ARCHITECTURE.md)

## 1. Tổng quan Kiến trúc
Hệ thống được thiết kế theo mô hình **Modular Monolith** (Node.js + Express + TypeScript) kết hợp với tách biệt **Cổng nộp phiếu ẩn danh (`Cast Gateway`)** và **4 schema PostgreSQL cách ly** nhằm bảo vệ bí mật lá phiếu ở cấp cấu trúc dữ liệu.

```mermaid
flowchart LR
  Browser["React SPA (apps/web)"] -->|"Cookie + CSRF (/api/v1/*)"| API["API Server (apps/api)"]
  Browser -->|"Không phiên, không IP (/cast/v1/*)"| CAST["Cast Gateway (/cast/v1)"]
  API --> CORE[("PostgreSQL: core")]
  API --> REG[("PostgreSQL: registry")]
  API --> AUD[("PostgreSQL: audit")]
  CAST --> BOX[("PostgreSQL: ballotbox")]
  API -.->|"Mã băm tùy chọn"| CHAIN["ACTVNElectionAnchor (contracts/)"]
```

## 2. Các nguyên tắc bảo mật cốt lõi
1. **Tách định danh khỏi nội dung phiếu**:
   - Schema `registry` lưu danh sách cử tri (`eligible_voters`) và trạng thái đã cấp credential (`voter_participation`) với mốc thời gian làm tròn 15 phút (`issued_bucket`).
   - Schema `ballotbox` lưu `spent_tokens` và `ballots` (chỉ chứa bản mã `ciphertext` và `received_bucket` 15 phút), **không có Foreign Key** sang `core` hay `registry`.
2. **Chống bỏ phiếu nhiều lần bằng 2 chốt chặn ACID**:
   - Chốt chặn 1: Transaction `SERIALIZABLE` + `UNIQUE(eligible_voter_id)` trên `registry.voter_participation`.
   - Chốt chặn 2: Transaction chèn đồng thời `spent_tokens.token_hash` (Primary Key) và `ballots.ciphertext_hash` (Unique).
3. **Bất biến dữ liệu bằng Database Trigger**:
   - Trigger `prevent_mutation()` trong [002_immutability_and_constraints.sql](../prisma/sql/002_immutability_and_constraints.sql) chặn mọi lệnh `UPDATE`/`DELETE` trên `ballotbox` và `audit.audit_logs`.
4. **Phân tách nhiệm vụ (SoD)**:
   - `SoD-01`: Không giữ đồng thời `COMMITTEE` và `SUPERVISOR` trong cùng cuộc bầu cử.
   - `SoD-02`: Ứng viên không giữ vai trò `COMMITTEE`/`SUPERVISOR`.
   - `SoD-03`: `SYSTEM_ADMIN` không giữ vai trò nghiệp vụ bầu cử.
   - `SoD-04`: Người đề nghị và người phê duyệt phải khác nhau (`CHECK (decided_by <> requested_by)`).
   - `SoD-05`: Admin không tự gán quyền hoặc tự khóa tài khoản của chính mình.
5. **Blockchain tùy chọn (`contracts/`)**:
   - Chỉ neo mã băm (`bytes32`) và bộ đếm (`uint32`/`uint64`) trên mạng riêng; không lưu PII hay lựa chọn phiếu.
