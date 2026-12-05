# TEST PLAN – ACTVN E-Voting

| Mục | Nội dung |
|---|---|
| Phiên bản | 1.0 |
| Ngày | 01/12/2026 |
| Vai trò | Senior QA Engineer (E-Voting Systems) |
| Phạm vi | Frontend (`apps/web`), Backend (`apps/api`), PostgreSQL (`prisma/`), Smart Contract (`contracts/`) |

---

## 1. Chiến lược Kiểm thử Đa tầng

Kiểm thử hệ thống bầu cử điện tử không chỉ dừng ở giao diện mà phải xác minh đồng thời **3 tầng**:
1. **Frontend (UI/UX & Client Crypto)**: Kiểm tra luồng thao tác, hiển thị lỗi, khóa nút khi gửi, bảo vệ route theo vai trò.
2. **Backend (API & Business Logic)**: Kiểm tra Zod validation, HTTP status codes (RFC 9457), RBAC/SoD, CSRF, rate limit, transaction rollback.
3. **Database (PostgreSQL)**: Kiểm tra dữ liệu thực tế trong 4 schema (`core`, `registry`, `ballotbox`, `audit`), ràng buộc `UNIQUE`, `CHECK`, `SERIALIZABLE` isolation, và trigger chặn `UPDATE`/`DELETE`.

---

## 2. Ma trận Test Cases Chi tiết (10 Nhóm & 11 Tình huống Bắt buộc)

### Nhóm 1: Authentication (`auth`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| TC-AUTH-01 | Đăng nhập thành công | UI + API + DB | Nhập đúng `username` + `password` tại `/login` | API trả `200`, gắn cookie `actvn_session` (`HttpOnly`, `SameSite=Strict`) và `csrf_token`. DB `core.user_sessions` có bản ghi `token_hash` (SHA-256), không lưu token gốc. |
| TC-AUTH-02 | Sai mật khẩu & khóa tài khoản (5 lần) | API + DB | Gửi `POST /api/v1/auth/login` sai mật khẩu 5 lần liên tiếp | Lần 1–4 trả `401` thông báo chung. Lần 5 cập nhật `failed_login_count = 5`, `locked_until > now()`. Lần 6 (dù đúng mật khẩu) trả `403`. |
| TC-AUTH-03 | Hết phiên đăng nhập (`401`) | UI + API | Xóa/hết hạn session trong DB, thao tác trên UI | API trả `401`, `apiClient` kích hoạt `unauthorizedHandler`, xóa cache phiên và điều hướng về `/login`. |
| TC-AUTH-04 | Đăng xuất | UI + API + DB | Bấm Đăng xuất (gửi kèm `X-CSRF-Token`) | API trả `204`, xóa cookie; `core.user_sessions.revoked_at` được cập nhật khác `NULL`. |

### Nhóm 2: Authorization & RBAC (`access`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| **TC-AUTHZ-01** *(Bắt buộc)* | **Người không có quyền truy cập API Admin** | API + UI | Dùng cookie của tài khoản `VOTER` hoặc `COMMITTEE` gọi `GET /api/v1/users` hoặc `POST /api/v1/users/:id/lock` | Backend `requireRole(['SYSTEM_ADMIN'])` chặn và trả `403 Forbidden`. Trên UI, truy cập trực tiếp `/admin` hiển thị trang `403 Không có quyền truy cập`. |
| TC-AUTHZ-02 | Vi phạm phân tách nhiệm vụ `SoD-01`, `SoD-03`, `SoD-05` | API + DB | Admin tự khóa mình (`SoD-05`); gán `COMMITTEE` cho người đang là `SUPERVISOR` (`SoD-01`); gán vai trò bầu cử cho `SYSTEM_ADMIN` (`SoD-03`) | API trả `403` (`SoD-05`) hoặc `409` (`SoD-01`, `SoD-03`). DB `core.user_roles` không phát sinh bản ghi mới. |
| TC-AUTHZ-03 | Chống IDOR hồ sơ sinh viên | API | Sinh viên A gọi `/api/v1/students/me/profile` | API chỉ lấy `req.authUser.id` từ session, không nhận `studentId` từ URL/body. |

### Nhóm 3: Election Management (`elections`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| TC-ELE-01 | Khóa cấu hình cần phê duyệt hai bên (`SoD-04`) | API + DB | `COMMITTEE` đề nghị `LOCK_CONFIG` -> tự duyệt -> `SUPERVISOR` duyệt | Tự duyệt bị chặn `403` (cả ở Service và `CHECK (decided_by <> requested_by)` trong DB). Khi `SUPERVISOR` duyệt, `elections.state = 'LOCKED'` và có `config_hash`. |
| TC-ELE-02 | Xung đột Optimistic Locking | API | Hai tab cùng sửa cấu hình `version = 1` | Tab 1 thành công (`version = 2`); Tab 2 bị từ chối `409 Conflict`. |
| **TC-ELE-03** *(Bắt buộc)* | **Thay đổi dữ liệu sau khi kết thúc bầu cử** | API + DB | Cuộc bầu cử ở `CLOSED` hoặc `PUBLISHED`. Gọi `PUT /config`, `POST /candidates`, `POST /voters/imports`, hoặc chạy SQL `UPDATE`/`DELETE` trên `ballotbox.ballots` | API trả `409 Conflict`. Ở DB, trigger `trg_ballots_immutable` ném ngoại lệ `RAISE EXCEPTION` chặn mọi `UPDATE`/`DELETE` trên `ballotbox` và `audit`. |

### Nhóm 4: Candidate Management (`candidates`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| TC-CND-01 | Thêm ứng viên khi `DRAFT` vs khi `LOCKED` | UI + API | Thêm ứng viên ở `DRAFT` -> khóa -> thử thêm/xóa tiếp | `DRAFT` trả `201`; sau `LOCKED` UI ẩn nút thao tác và API trả `409 Conflict`. |
| TC-CND-02 | Chống `SoD-02` (Cán bộ làm ứng viên) | API | Thêm sinh viên đang giữ vai trò `COMMITTEE` vào danh sách ứng viên | API trả `409 Conflict`, không chèn vào `core.candidates`. |
| TC-CND-03 | Chống IDOR `contestId` | API | Gửi `contestId` của cuộc bầu cử khác vào `/elections/:el1/candidates` | API trả `404 NotFoundError`. |

### Nhóm 5: Voter Eligibility (`voter-roll`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| **TC-VTR-01** *(Bắt buộc)* | **Sinh viên không thuộc danh sách cử tri** | UI + API + DB | Sinh viên B (`ACTIVE` nhưng không có trong `eligible_voters` của `el-1`) gọi `/voters/me` và `/credentials` | `/voters/me` trả `{ isEligible: false }`. UI không hiện nút "Bỏ phiếu ngay". Nếu gọi thẳng `POST /credentials`, API trả `409 Conflict`, không tạo bản ghi trong `registry.voter_participation`. |
| TC-VTR-02 | Nhập danh sách cử tri có dòng lỗi & trùng | API + DB | Import danh sách gồm mã hợp lệ, mã trùng và mã không tồn tại | Trả về báo cáo `insertedCount` và danh sách `errors` theo từng dòng; `eligible_voters` chỉ chứa các dòng hợp lệ. |

### Nhóm 6: Voting (`voting` — Cấp Credential & Cast Gateway)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| **TC-VOTE-01** *(Bắt buộc)* | **Sinh viên bỏ phiếu hai lần** | UI + API + DB | Sinh viên A đã bỏ phiếu xong, gọi lại `POST /credentials` hoặc dùng lại `(token, signature)` cũ gọi `POST /cast/v1/ballots` với phiếu mới | Kênh 1: `uq_participation_eligible_voter` chặn cấp credential lần 2 (`409`). Kênh 2: `spent_tokens.token_hash` (PK) chặn dùng lại credential (`409`). DB `ballotbox.ballots` chỉ có đúng 1 phiếu. |
| **TC-VOTE-02** *(Bắt buộc)* | **Hai request bỏ phiếu đồng thời (Race Condition)** | API + DB | Bắn đồng thời 2 request `POST /credentials` (cùng user) hoặc 2 request `POST /cast/v1/ballots` (cùng token, khác ciphertext) bằng `Promise.all` | Transaction `SERIALIZABLE` + `UNIQUE` constraint bảo đảm **chỉ 1 request thành công (`201`)**, request còn lại nhận `409 Conflict`. DB chỉ có đúng 1 bản ghi. |
| **TC-VOTE-03** *(Bắt buộc)* | **Bỏ phiếu trước giờ mở** | API + DB | Cuộc bầu cử đang `LOCKED` hoặc `now < openAt`. Gọi `POST /credentials` và `POST /cast/v1/ballots` | API trả `409 Conflict`. Không phát sinh dòng nào trong `voter_participation`, `spent_tokens`, `ballots`. |
| **TC-VOTE-04** *(Bắt buộc)* | **Bỏ phiếu sau giờ đóng** | API + DB | Cuộc bầu cử `CLOSED` hoặc `now > closeAt`. Gọi `POST /credentials` và `POST /cast/v1/ballots` | API trả `409 Conflict`. Không phát sinh dòng nào trong DB. |
| **TC-VOTE-05** *(Bắt buộc)* | **Chọn vượt số lượng ứng viên** | UI + Engine | Contest quy định `maxSelections = 2`. Trên UI thử chọn người thứ 3; ở Tally Engine thử nạp phiếu có 3 lựa chọn | UI không cho chọn quá 2. Nếu client bị chỉnh sửa để gửi phiếu có 3 lựa chọn, `Tally Engine` phân loại thành `OVERVOTE` (không tính cho ứng viên). |
| **TC-VOTE-06** *(Bắt buộc)* | **Phiếu bị gửi thiếu dữ liệu** | API | Gửi `POST /cast/v1/ballots` thiếu `token`, `signature`, hoặc `ciphertextBase64` không hợp lệ | Zod middleware chặn ngay với `400 Bad Request` (`VALIDATION_ERROR`), không mở transaction DB. |
| **TC-VOTE-07** *(Bắt buộc)* | **Lỗi database trong lúc gửi phiếu** | API + DB | Giả lập lỗi DB khi `INSERT INTO ballotbox.ballots` sau khi đã `INSERT INTO ballotbox.spent_tokens` trong `castBallotTx` | Transaction tự động **ROLLBACK** toàn bộ: `spent_tokens` không bị tiêu thụ oan, cử tri vẫn có thể thử gửi lại bằng đúng `(token, signature)`. |
| TC-VOTE-08 | Gửi lại an toàn (Idempotent Retry) | API + DB | Gửi lại `POST /cast/v1/ballots` với **cùng** `ciphertextBase64` khi mạng lag | API trả `201` với biên nhận cũ, `ballotbox.ballots` không tăng thêm dòng. |

### Nhóm 7 & 8: Vote Counting & Result Publication (`results`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| TC-CNT-01 | Chặn vi phạm đối soát `R1` | API + DB | Ghi kết quả có `totalBallotsCast > totalCredentialsIssued` | API trả `409 Conflict`, không lưu vào `core.election_results`. |
| **TC-RES-01** *(Bắt buộc)* | **Truy cập kết quả khi chưa được phép công bố** | UI + API | Kết quả mới ở trạng thái `PRELIMINARY`. Tài khoản `VOTER` gọi `GET /api/v1/elections/:id/results` | API trả `404` (chưa có bản `PUBLISHED`). `GET /results/preliminary` chặn `VOTER` với `403 Forbidden`. |
| TC-RES-02 | Công bố kết quả chính thức | API + DB | `SUPERVISOR` gọi `POST /results/publish` | `election_results.status = 'PUBLISHED'` và `elections.state = 'PUBLISHED'` được cập nhật trong cùng 1 transaction. |

### Nhóm 9: Audit Logs (`audit`)
| ID | Tình huống | Tầng kiểm thử | Bước thực hiện & Dữ liệu | Kết quả mong đợi (UI + API + DB) |
|---|---|---|---|---|
| TC-AUD-01 | Toàn vẹn chuỗi băm & phát hiện giả mạo | API + DB | Ghi liên tiếp 3 sự kiện -> chạy `/verify` -> sửa 1 byte bằng quyền superuser -> chạy lại `/verify` | Lần 1: `{ valid: true }`. Lần 2: phát hiện sai `recordHash` tại đúng `brokenAtSeq`. |
| TC-AUD-02 | Lọc dữ liệu nhạy cảm khỏi log | Unit + API | Truyền `token`, `choices`, `password`, `ip` vào `auditService.logEvent` | `scrubPayload` loại bỏ toàn bộ trường nhạy cảm trước khi tính hash và lưu DB. |

### Nhóm 10: Security (Checklist & Penetration Testing)
- [ ] **Tách schema & vai trò DB**: Kiểm tra role `app_core` không `SELECT` được `ballotbox.ballots`; role `app_cast` không `SELECT` được `registry.students`.
- [ ] **Bí mật phiếu**: Kiểm tra `ballotbox.ballots` và `audit.audit_logs` hoàn toàn không chứa `student_id`, `user_id` hay lựa chọn rõ.
- [ ] **Làm tròn thời gian**: Kiểm tra `issued_bucket`, `received_bucket`, `spent_bucket` luôn là bội số của 15 phút.
- [ ] **CSRF**: Gọi `POST`/`PUT`/`DELETE` thiếu hoặc sai `X-CSRF-Token` bị chặn `403`.
- [ ] **Rate Limit**: Gọi `/login` quá 15 lần / 15 phút bị chặn `429 Too Many Requests`.
- [ ] **Smart Contract**: Kiểm tra `ACTVNElectionAnchor.test.ts` chặn attacker, chặn nhảy cóc trạng thái, chặn `totalBallotsCast > totalCredentialsIssued`.

---

## 3. Kế hoạch Unit Test, Integration Test & End-to-End Test

### 3.1 Unit Tests (Vitest — `apps/api/src/modules/**/*.test.ts`)
Đã triển khai sẵn bộ unit test cho 10 module Backend:
- `auth.service.test.ts`, `access.service.test.ts`, `users.service.test.ts`, `students.service.test.ts`, `elections.service.test.ts`, `candidates.service.test.ts`, `voterRoll.service.test.ts`, `voting.service.test.ts`, `results.service.test.ts`, `audit.service.test.ts`.
- Lệnh chạy: `cd apps/api && npm test`.

### 3.2 Integration Tests (API + PostgreSQL thật)
Kiểm thử trên cơ sở dữ liệu PostgreSQL chạy qua Docker/local đã áp dụng `001_schemas_and_roles.sql` và `002_immutability_and_constraints.sql`:
1. **Concurrency Test (`TC-VOTE-02`)**: Dùng `Promise.all` gửi 10 request đồng thời vào `POST /credentials` và `POST /cast/v1/ballots` để xác minh `SERIALIZABLE` + `P2002` chỉ cho phép 1 thành công.
2. **Trigger Immutability Test (`TC-ELE-03`)**: Thực thi câu lệnh `UPDATE ballotbox.ballots` và `DELETE FROM audit.audit_logs` trực tiếp qua kết nối DB để xác minh trigger `prevent_mutation()` hoạt động.
3. **Transaction Rollback Test (`TC-VOTE-07`)**: Dùng `vi.spyOn` hoặc lỗi DB giả lập tại bước tạo `ballot` để xác nhận `spent_tokens` được rollback sạch sẽ.

### 3.3 End-to-End (E2E) Tests (Playwright — `apps/web`)
Kịch bản E2E toàn vòng đời trên trình duyệt (Mobile `390x844` & Desktop `1280x800`):
1. `Admin` tạo tài khoản và gán vai trò `COMMITTEE` + `SUPERVISOR` (có căn cứ).
2. `Committee` tạo cuộc bầu cử, thêm Contest, thêm Ứng viên, import danh sách Sinh viên, đề nghị `LOCK_CONFIG`.
3. `Supervisor` đăng nhập phê duyệt `LOCK_CONFIG` -> `Committee` mở bỏ phiếu.
4. `Student` đăng nhập trên màn hình mobile, bỏ phiếu 2 bước, xác nhận nhận được `Receipt Hash` và tải file `.json`.
5. `Student` tải lại trang -> nút "Bỏ phiếu ngay" biến mất, hiện "Đã hoàn tất bỏ phiếu".
6. `Committee` đóng phiếu -> ghi kết quả sơ bộ -> `Supervisor` công bố -> `Student` xem được kết quả chính thức.
