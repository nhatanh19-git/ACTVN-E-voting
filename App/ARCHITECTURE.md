# ARCHITECTURE – ACTVN E-Voting

**Hệ thống Kiểm đếm phiếu bầu cho Học viện Kỹ thuật Mật mã**

| Mục | Nội dung |
|---|---|
| Phiên bản | 0.1 (bản nháp để rà soát) |
| Ngày | 01/12/2026 |
| Vai trò | Senior Software Architect |
| Đầu vào | PRD ACTVN E-Voting v0.1 (mã FR, NFR, BR, GĐ, RK trích dẫn từ PRD) |
| Phạm vi | Thiết kế kiến trúc. **Không có mã nguồn.** Sơ đồ dùng Mermaid |

---

## 0. Quy ước

- **[GĐ-Axx]**: giả định kiến trúc của người thiết kế, chưa được xác nhận. Danh mục ở Mục 21.
- **[CẦN XÁC NHẬN]**: nội dung thuộc quy định hoặc quyết định của Học viện. Kiến trúc để dạng tham số, không tự đặt giá trị.
- **[CẦN KIỂM TRA]**: thông tin kỹ thuật (phiên bản thư viện, tính năng công cụ) cần được kiểm tra khi bắt đầu hiện thực, vì có thể đã thay đổi.
- **ADR-xx**: quyết định kiến trúc, tổng hợp ở Mục 18.
- Mã PRD được trích nguyên văn: FR-BAL-05, NFR-SEC-01, BR-13, v.v.

---

## 1. Tóm tắt kiến trúc

1. **Modular monolith** (một API Node.js + Express chia module rõ ràng), cộng **ba tiến trình nền cô lập**: Tally Worker, CVR Worker, Chain Worker. Không dùng microservice vì đội nhỏ và cần giao dịch dữ liệu nhất quán (ADR-01).
2. **Hai chế độ vận hành tách biệt** dùng chung một lõi kiểm đếm (`Tally Engine`): **Election Mode** (bầu cử thật của Học viện) và **CVR Lab** (chạy dataset Cast Vote Records 2020 để kiểm chứng, đối soát và phân tích). Hai chế độ không chia sẻ schema, vai trò cơ sở dữ liệu hay khóa (ADR-02).
3. **Bí mật phiếu bằng cấu trúc, không bằng lời hứa**: danh tính cử tri và nội dung phiếu nằm ở hai schema khác nhau, được nối với nhau bằng *credential ẩn danh dùng chữ ký mù*; phiếu được mã hóa ngay trong trình duyệt bằng khóa công khai của cuộc bầu cử; khóa giải mã chia theo ngưỡng cho nhiều bên (ADR-03, ADR-04).
4. **Không ai một mình** khóa cấu hình, mở kiểm đếm hay công bố: luồng phê duyệt hai bên được cài trong máy trạng thái của cuộc bầu cử, kèm điều kiện mật mã ở bước giải mã (ADR-05).
5. **Kiểm toán nhiều lớp**: nhật ký chuỗi băm trong PostgreSQL, cây Merkle cho kho phiếu, bản chụp cấu hình và kết quả có mã toàn vẹn, công cụ xác minh độc lập (ADR-06).
6. **Blockchain là tùy chọn và chỉ là mạng riêng nhiều đơn vị.** Chỉ ghi mã băm, số đếm, dấu thời gian. Tuyệt đối không ghi định danh hay lựa chọn phiếu; không dùng blockchain công khai (ADR-07).
7. **CVR Lab tái hiện đầy đủ quy trình của Nhóm nghiên cứu**: chuẩn hóa nhiều định dạng, ghép phiếu phân mảnh, đối soát với kết quả chính thức bằng độ lệch `discrepancy`, đối sánh tên đơn vị bầu, kiểm tra rủi ro lộ phiếu ở nhóm nhỏ, phân tích bằng cột (Parquet) (Mục 3 và Mục 14).
8. Mọi **quy tắc bầu cử là tham số cấu hình** (BR-02, BR-10, BR-14 đến BR-16); engine không chứa quy định cứng.

---

## 2. Phạm vi, ràng buộc và động lực kiến trúc

### 2.1 Ràng buộc từ yêu cầu

| Ràng buộc | Nguồn | Hệ quả thiết kế |
|---|---|---|
| React + TypeScript + Vite, Tailwind CSS | Yêu cầu Prompt 02 | SPA, thiết kế mobile-first |
| Node.js + Express | Yêu cầu Prompt 02 | API REST, module hóa thủ công (không dùng framework có DI nặng) |
| PostgreSQL + Prisma ORM | Yêu cầu Prompt 02 | Nhiều schema, vai trò DB tách biệt; phần Prisma không làm được thì dùng SQL thuần có kiểm soát (Mục 7.4) |
| Hardhat + Solidity, **tùy chọn** | Yêu cầu Prompt 02 | Module cắm thêm, hệ thống chạy đủ chức năng khi tắt module này |
| Không đưa định danh hay lựa chọn phiếu lên blockchain công khai | Yêu cầu Prompt 02 | Chỉ mạng riêng; chỉ dữ liệu băm (Mục 13) |
| Không viết mã ở giai đoạn này | Yêu cầu Prompt 02 | Tài liệu chỉ chứa thiết kế, tên giao diện, sơ đồ |
| Dataset: Cast Vote Records – U.S. Election 2020 | Yêu cầu Prompt 02 | CVR Lab (Mục 3 và 14) |
| Không tự đặt quy chế của Học viện | PRD Mục 0 | Tham số hóa, nhãn [CẦN XÁC NHẬN] |

### 2.2 Hai chế độ vận hành

| Tiêu chí | Election Mode (bầu cử thật) | CVR Lab (chạy dataset) |
|---|---|---|
| Mục đích | Tổ chức bầu cử ACTVN, kiểm đếm, công bố, kiểm toán | Kiểm chứng engine ở quy mô lớn, tái hiện quy trình của Nhóm nghiên cứu, phân tích hành vi phiếu |
| Dữ liệu | Cử tri, phiếu mã hóa, nhật ký kiểm toán | Phiếu CVR đã ẩn danh sẵn, không có danh sách cử tri |
| Danh tính | Có, tách khỏi phiếu | Không có (CVR không chứa danh tính) |
| Schema DB | `core`, `registry`, `ballotbox`, `audit` | `cvr`, `jobs` (và đọc Parquet chỉ đọc) |
| Người dùng | Bốn vai trò theo PRD | Ánh xạ vào vai trò sẵn có bằng quyền `LAB_RUN`, `LAB_VIEW` (GĐ-A04) |
| Lõi dùng chung | `packages/tally-core`, `packages/shared` | `packages/tally-core`, `packages/shared` |
| Mức rủi ro dữ liệu | Rất cao | Thấp (dữ liệu công khai, đã xử lý riêng tư) |

### 2.3 Động lực kiến trúc (các yêu cầu quyết định thiết kế)

| Động lực | Yêu cầu PRD | Cơ chế kiến trúc chính |
|---|---|---|
| Bí mật lá phiếu | NFR-SEC-01, BR-13, RK-11 | Tách schema, credential chữ ký mù, mã hóa phía client, giảm tương quan metadata |
| Không can thiệp bởi người có đặc quyền | NFR-SEC-03, NFR-SEC-06, RK-12 | Khóa ngưỡng, phân tách vai trò DB, kho phiếu chỉ ghi thêm, kiểm tra toàn vẹn |
| Một người một phiếu | BR-03, FR-BAL-05, RK-14 | Ràng buộc duy nhất ở DB cho credential và token đã dùng |
| Kiểm chứng được | BR-17, BR-18, FR-AUD-01 đến 03 | Chuỗi băm, cây Merkle, biên nhận, công cụ xác minh độc lập |
| Đổi quy chế không sửa phần mềm | NFR-OPS-02, BR-02 đến BR-16 | Mô hình Contest và Rule có tham số, engine thuần hàm |
| Chịu tải 500 phiên, 100 cuộc song song | NFR-PERF-01 đến 04 | Cast Gateway nhẹ, nộp phiếu một giao dịch, tính tổng ở worker |
| Chạy được dataset 166 triệu dòng | Yêu cầu Prompt 02 | Parquet chỉ đọc, DuckDB nhúng (đề xuất), nạp có chọn lọc (Mục 14.4) |

### 2.4 Giả định kiến trúc

| Mã | Giả định |
|---|---|
| GĐ-A01 | Đội phát triển nhỏ (vài người), nên ưu tiên đơn giản vận hành |
| GĐ-A02 | Triển khai trên hạ tầng của Học viện bằng container (liên quan NFR-OPS-03 [CẦN XÁC NHẬN]) |
| GĐ-A03 | Quy mô tải theo GĐ-19 của PRD (5.000 cử tri, 500 phiên đồng thời, 100 cuộc song song) |
| GĐ-A04 | CVR Lab dùng chung ứng dụng nhưng tách schema, tách vai trò DB; quyền `LAB_RUN` cho Election Committee và System Admin, `LAB_VIEW` cho Election Supervisor |
| GĐ-A05 | Khóa giải mã chia ngưỡng 3 trên 5 người giữ (ví dụ 2 Ban tổ chức, 2 Giám sát, 1 đơn vị an toàn thông tin); con số do Học viện quyết định [CẦN XÁC NHẬN] |
| GĐ-A06 | Dataset tải về máy cục bộ, không gọi dịch vụ ngoài khi chạy; cần khoảng vài GB ổ đĩa trống |
| GĐ-A07 | Để tái hiện bước đối soát với kết quả chính thức cần thêm dữ liệu tham chiếu (Nhóm nghiên cứu dùng bộ kết quả cấp precinct của MIT Election Data + Science Lab). Người dùng chỉ định CVR nên bộ tham chiếu là **dữ liệu phụ cần tải thêm hoặc tự cung cấp** |
| GĐ-A08 | Trình duyệt người dùng hỗ trợ Web Crypto API (hầu hết trình duyệt hiện nay) |
| GĐ-A09 | Nếu dùng blockchain: mạng riêng có nhiều đơn vị cùng vận hành nút (xem Mục 13.6) |
| GĐ-A10 | Khoảng làm tròn thời gian cho credential và phiếu là 15 phút (tham số); độ trễ ngẫu nhiên phía client cấu hình được |

---

## 3. Phân tích dataset CVR 2020 phục vụ thiết kế

Nội dung Mục 3 lấy từ bài báo mô tả dataset (Kuriwaki, Reece, Baltz và cộng sự, *Scientific Data* 11, 1304, 2024; bản arXiv 2411.05020). Trang Dataverse không đọc được tự động khi soạn tài liệu, nên các số liệu dưới đây theo bài báo, **cần đối chiếu với codebook và số phiên bản của tệp bạn tải về** [CẦN KIỂM TRA]. Bài báo có nhắc đến phiên bản 2 của dataset.

### 3.1 Thông tin cốt lõi

| Mục | Nội dung theo bài báo |
|---|---|
| Tên và DOI | Cast Vote Records: A Database of Ballots from the 2020 U.S. Election; doi:10.7910/DVN/PQQ3KV |
| Bản chất | Mỗi cvr_id là một phiếu ẩn danh trong một quận (county); mỗi dòng là một lựa chọn của phiếu đó ở một cuộc tranh cử (dạng *long*) |
| Quy mô | 166.470.734 dòng; 42,7 triệu phiếu; 20 bang; 362 quận được phát hành; hơn 2.200 ứng viên |
| Phạm vi cuộc bầu | 6 chức vụ: Tổng thống, Thống đốc, Thượng viện và Hạ viện Liên bang, Thượng viện và Hạ viện Bang |
| Định dạng | Parquet, phân vùng theo `state=.../county_name=.../part-0.parquet`; khoảng 700 MB dạng Parquet so với khoảng 20 GB dạng văn bản thuần |
| Biến | state, county_name, cvr_id, precinct_medsl, precinct_cvr, office, district, candidate, party, party_detailed, magnitude |
| Giá trị đặc biệt của `candidate` | UNDERVOTE (bỏ trống hoặc máy không đọc được), OVERVOTE (chọn quá số cho phép), WRITEIN (viết tay). Dữ liệu thực tế còn có các giá trị như NOT QUALIFIED |
| `magnitude` | Hầu hết bằng 1. Riêng Hạ viện Bang của Arizona và West Virginia cho chọn đến 2 hoặc 3 người |
| Mã phiếu | cvr_id duy nhất trong state và county; không chỉ ra thời điểm hay danh tính cử tri |
| Phiếu phân mảnh | Khoảng 30 quận có phiếu nhiều trang bị tách; khoảng 20 quận được ghép lại, khoảng 10 quận không ghép được (gồm Los Angeles, San Francisco, San Bernardino, Ventura) |

### 3.2 Việc Nhóm nghiên cứu đã làm và chức năng hệ thống phải có

| # | Việc của Nhóm nghiên cứu | Chức năng hệ thống (CVR Lab) | Module |
|---|---|---|---|
| T1 | Thu thập tệp CVR nhiều nhà sản xuất máy (Dominion, Hart, ES&S); khoảng 15% quận ở dạng JSON hoặc XML, còn lại CSV hoặc Excel | Bộ nạp theo từng định dạng (adapter), nạp tệp thô có ghi mã băm tệp | `cvr-ingest` |
| T2 | Chuẩn hóa về một dạng *long* thống nhất | Chuẩn hóa về mô hình Ballot, Contest, Selection chung | `cvr-normalize` |
| T3 | Gán đảng cho ứng viên, mã hóa phiếu không hợp lệ nhất quán, chuẩn hóa tên ứng viên | Từ điển ứng viên và đảng, quy tắc phân loại UNDERVOTE, OVERVOTE, WRITEIN | `cvr-normalize` |
| T4 | Gán cvr_id cho từng cử tri trong quận | Cấp và kiểm tra tính duy nhất của khóa phiếu (state, county, cvr_id) | `cvr-normalize` |
| T5 | Ghép trang của phiếu bị phân mảnh bằng cột nhóm và cột đích (thuật toán trong Phụ lục A của bài báo) | Bộ ghép phiếu phân mảnh có cấu hình cột nhóm và cột đích theo quận; báo cáo số phiếu không ghép được | `cvr-fragment` |
| T6 | Đối chiếu tổng phiếu với kết quả chính thức; độ lệch quận là giá trị lớn nhất theo ứng viên của \|N_c − N_v\| / N_v; chỉ phát hành quận có độ lệch từ 1% trở xuống | Bộ đối soát: tính độ lệch theo ứng viên và quận, phân loại đạt hoặc không đạt, ngưỡng cấu hình (mặc định 1%) | `cvr-validate` |
| T7 | Điều tra nguyên nhân lệch: thiếu precinct, thiếu phương thức bỏ phiếu (thư, trực tiếp, tạm thời), bị che dữ liệu nhóm nhỏ, phiếu kiểm tay | Danh mục nguyên nhân lệch, ghi chú theo quận, xuất báo cáo | `cvr-validate` |
| T8 | Chuẩn hóa tên precinct bằng khớp mờ và đối chiếu số phiếu để nối với dữ liệu chuẩn | Bảng đối chiếu tên đơn vị (crosswalk) tạo bán tự động, có bước duyệt tay | `cvr-crosswalk` |
| T9 | Bảo vệ riêng tư: gộp precinct để tránh phiếu bị lộ khi một nhóm cùng kiểu phiếu đều chọn cùng ứng viên (5.391 lựa chọn, 0,003%) | Bộ phát hiện *revealed votes* và gộp nhóm, ngưỡng nhóm tối thiểu cấu hình | `cvr-privacy` |
| T10 | Lưu Parquet phân vùng theo bang và quận, truy vấn theo cột | Kho Parquet chỉ đọc, truy vấn qua DuckDB nhúng hoặc đường nạp vào PostgreSQL | `cvr-store` |
| T11 | Đếm theo chức vụ, lọc cuộc tranh cử có cả hai đảng, phân loại cử tri theo phiếu còn lại, bảng chéo (ví dụ mức trung thành đảng và chia phiếu giữa các chức vụ) | Bộ phân tích có sẵn: đếm theo chức vụ, tỷ lệ bỏ trống và quá số, chia phiếu, bảng chéo | `cvr-analytics` |
| T12 | Công bố mã nguồn và nhật ký chẩn đoán theo từng quận | Báo cáo chạy (run report) có phiên bản mã, tham số, mã băm đầu vào, kết quả | `cvr-report` |

### 3.3 Giới hạn của dataset (cần nói rõ khi thiết kế)

| Giới hạn | Hệ quả | Cách xử lý |
|---|---|---|
| Không có danh sách cử tri, không có danh tính | Không thể kiểm thử xác thực, tư cách cử tri, phát hành credential, chống bỏ phiếu trùng bằng dataset này | Bộ sinh dữ liệu giả lập (synthetic generator) cho Election Mode (Mục 14.7) |
| Không có dấu thời gian bỏ phiếu | Không thể kiểm thử chống tương quan thời gian | Bộ sinh dữ liệu giả lập |
| Chỉ 6 chức vụ cấp bang và liên bang | Không có cấu trúc BCH Đoàn, BCH Hội, ban cán sự lớp | Bộ sinh dữ liệu giả lập theo cấu trúc Học viện; dùng CVR để kiểm tra **tính đúng và hiệu năng của engine đếm** |
| Hầu hết chỉ chọn một người (magnitude = 1) | Ít ca kiểm thử chọn nhiều người | Dùng Hạ viện Bang Arizona và West Virginia (magnitude 2 hoặc 3) cho ca nhiều ghế; bổ sung ca giả lập |
| Dữ liệu CVR có thể thiếu phiếu (kiểm tay, tạm thời, thư) | Tổng CVR có thể lệch so với kết quả chính thức | Chính là mục đích của bộ đối soát; không coi CVR là kết quả chính thức |
| Có quận bị che dữ liệu nhóm nhỏ | Một số quận thiếu lựa chọn ở kiểu phiếu nhỏ | Hệ thống không cố khôi phục dữ liệu bị che |
| Phiếu viết tay ở một số máy mất khi chuyển Excel sang CSV | Số WRITEIN có thể thấp hơn thực tế | Ghi chú trong báo cáo chất lượng |
| Phiên bản dataset có thể đổi | Số dòng và danh sách quận thay đổi | Ghi phiên bản và mã băm đầu vào vào mọi báo cáo chạy |

### 3.4 Ánh xạ mô hình dữ liệu CVR sang miền ACTVN

| CVR 2020 | Mô hình chung của hệ thống | ACTVN (Election Mode) |
|---|---|---|
| (state, county_name) | Đơn vị phạm vi cấp trên (Jurisdiction) | Học viện, khoa |
| precinct | Đơn vị bầu cử (Unit) | Lớp, chi đoàn, chi hội |
| (state, county_name, cvr_id) | Ballot | Một phiếu bầu ẩn danh |
| (state, office, district) | Contest | Một cuộc bầu (ví dụ BCH Đoàn, chức danh lớp trưởng) |
| candidate, party | Candidate, Affiliation | Ứng viên, đơn vị hoặc tổ chức (tùy chọn) |
| magnitude | `maxSelections` | Số lựa chọn tối đa trên phiếu (BR-10) |
| UNDERVOTE, OVERVOTE, WRITEIN | Loại lựa chọn đặc biệt (SelectionKind) | Phiếu trắng, quá số, ghi tay (nếu quy chế cho phép) |
| Kiểu phiếu (ballot style) | BallotStyle | Danh sách cuộc bầu một cử tri được tham gia |

### 3.5 Dataset kiểm thử được gì cho Học viện

| Năng lực của hệ thống Học viện | Dùng được CVR 2020? | Ghi chú |
|---|---|---|
| Kiểm đếm tự động, đúng và lặp lại được (FR-CNT-04, 05) | **Có** | So tổng với kết quả tham chiếu; chạy lại cho cùng kết quả |
| Hiệu năng kiểm đếm (NFR-PERF-03) | **Có** | Quy mô lớn hơn nhu cầu Học viện nhiều lần, dùng làm kiểm thử chịu tải |
| Xử lý phiếu trắng, quá số, nhiều lựa chọn (BR-10, BR-14) | **Có một phần** | Có UNDERVOTE, OVERVOTE, magnitude 2 hoặc 3 |
| Đối soát và phát hiện sai lệch (FR-CNT-02, FR-AUD-03) | **Có một phần** | Cần dữ liệu tham chiếu (GĐ-A07) |
| Công bố CVR ẩn danh và bảo vệ nhóm nhỏ (Mục 11.7) | **Có** | Bài học trực tiếp từ T9 |
| Phân tích tỷ lệ bỏ trống, chia phiếu (FR-RES-04 mở rộng) | **Có** | Phần thống kê nâng cao |
| Xác thực, credential, chống phiếu trùng, kiểm toán chuỗi băm | **Không** | Dùng dữ liệu giả lập |
| Luồng phê duyệt hai bên, khóa ngưỡng | **Không** | Dùng kịch bản kiểm thử E2E |

### 3.6 Việc cần kiểm tra khi tải dataset

- Số phiên bản và danh sách quận của tệp (bài báo nhắc phiên bản 2).
- Giấy phép sử dụng và yêu cầu trích dẫn trên trang Dataverse.
- Codebook và tệp `county_info.xlsx` đi kèm.
- Tên cột thực tế (bài báo có chỗ viết `case_id` và `cvr_id`; coi `cvr_id` theo bảng biến).

---

## 4. Kiến trúc tổng thể

### 4.1 Sơ đồ ngữ cảnh hệ thống

```mermaid
flowchart LR
  V["Voter - Sinh viên"]
  C["Election Committee"]
  S["Election Supervisor"]
  A["System Admin"]
  R["Người chạy và phân tích CVR"]
  SYS["ACTVN E-Voting"]
  IDP["Nguồn danh tính của Học viện - SSO, tùy chọn"]
  MAIL["Email hoặc thông báo, tùy chọn"]
  CHAIN["Mạng blockchain riêng nhiều đơn vị, tùy chọn"]
  DS["Dataset CVR 2020 - Harvard Dataverse, tải về cục bộ"]
  REF["Dữ liệu tham chiếu kết quả chính thức - tải thêm hoặc tự cung cấp"]

  V -->|"Bỏ phiếu, xem kết quả"| SYS
  C -->|"Thiết lập, mở, đóng, kiểm đếm, công bố"| SYS
  S -->|"Phê duyệt, giám sát, kiểm tra toàn vẹn"| SYS
  A -->|"Tài khoản, vận hành, sao lưu"| SYS
  R -->|"Chạy dataset, xem báo cáo"| SYS
  SYS <-->|"Xác thực, tùy chọn"| IDP
  SYS -->|"Thông báo"| MAIL
  SYS -->|"Chỉ mã băm và số đếm"| CHAIN
  DS -->|"Tệp Parquet chỉ đọc"| SYS
  REF -->|"Đối soát"| SYS
```

### 4.2 Sơ đồ thành phần (container)

```mermaid
flowchart TB
  subgraph Client["Trình duyệt người dùng"]
    SPA["React SPA - TypeScript, Vite, Tailwind"]
    CRY["Module mật mã phía client - Web Crypto"]
  end

  subgraph Edge["Vùng biên"]
    NGX["Reverse proxy - TLS, giới hạn tần suất, WAF"]
    STATIC["Máy chủ tệp tĩnh - bản build SPA"]
  end

  subgraph App["Vùng ứng dụng"]
    API["API Server - Node.js, Express, các module nghiệp vụ"]
    CAST["Cast Gateway - cổng nộp phiếu ẩn danh, không phiên, không ghi IP"]
  end

  subgraph Iso["Vùng cô lập kiểm đếm"]
    TALLY["Tally Worker - giải mã và đếm trong bộ nhớ"]
  end

  subgraph Jobs["Vùng xử lý nền"]
    CVRW["CVR Worker - nạp, chuẩn hóa, đối soát, phân tích"]
    CHW["Chain Worker - đẩy mã băm lên mạng riêng, tùy chọn"]
  end

  subgraph Data["Vùng dữ liệu"]
    PGC[("PostgreSQL schema core")]
    PGR[("PostgreSQL schema registry")]
    PGB[("PostgreSQL schema ballotbox")]
    PGA[("PostgreSQL schema audit")]
    PGV[("PostgreSQL schema cvr")]
    PGJ[("PostgreSQL schema jobs - hàng đợi")]
    PQ[("Kho Parquet CVR - chỉ đọc")]
  end

  SPA --> NGX
  NGX --> STATIC
  NGX --> API
  NGX --> CAST
  CRY -.-> SPA

  API --> PGC
  API --> PGR
  API --> PGA
  API --> PGJ
  CAST --> PGB
  CAST --> PGA

  TALLY -->|"Đọc phiếu mã hóa"| PGB
  TALLY -->|"Ghi kết quả"| PGC
  TALLY --> PGA

  CVRW --> PQ
  CVRW --> PGV
  CVRW --> PGJ
  CHW --> PGJ
  CHW --> PGA
  CHW -->|"Mã băm"| CHAINNET["Mạng blockchain riêng - Hardhat, Solidity"]
```

Giải thích các đường nối quan trọng:

- `API` **không** có quyền đọc schema `ballotbox`. Chỉ `CAST` ghi và `TALLY` đọc (vai trò DB riêng, Mục 7.1).
- `CAST` **không** có quyền đọc schema `registry`, nên không thể nối phiếu với cử tri.
- `TALLY` chạy ở vùng cô lập, không nhận kết nối vào từ Internet, chỉ nhận lệnh qua hàng đợi sau khi đủ phê duyệt.
- `CVR Worker` chỉ làm việc với schema `cvr` và kho Parquet; không chạm dữ liệu bầu cử thật.

### 4.3 Phong cách kiến trúc và lý do

| Quyết định | Lý do | Đánh đổi |
|---|---|---|
| Modular monolith cho nghiệp vụ (ADR-01) | Giao dịch nhất quán giữa cấu hình, phê duyệt, nhật ký; ít thành phần phải vận hành; hợp quy mô và đội nhỏ | Cần kỷ luật ranh giới module để không rối (quy tắc ở Mục 6.3) |
| Tách `Cast Gateway` thành tiến trình riêng nhưng cùng mã nguồn | Cổng nộp phiếu không có phiên và không lưu IP, cấu hình bảo mật khác hẳn API chính | Thêm một dịch vụ cần theo dõi |
| Tách `Tally Worker` | Là nơi duy nhất nhìn thấy phiếu rõ; cần cô lập mạng, bộ nhớ, quyền | Cần quy trình cấp khóa ngưỡng (Mục 11.4) |
| Tách `CVR Worker` | Tác vụ nặng, chạy lâu, không được làm chậm kỳ bầu cử | Cần hàng đợi và theo dõi tiến độ |
| Hàng đợi bằng PostgreSQL (ADR-08) | Không thêm Redis; đủ cho quy mô này | Thông lượng thấp hơn hàng đợi chuyên dụng; chấp nhận được |

### 4.4 Vùng tin cậy

| Vùng | Thành phần | Mức tin cậy | Ai được vào |
|---|---|---|---|
| Z0 Không tin cậy | Trình duyệt, mạng Internet | Không tin | Mọi người |
| Z1 Biên | Reverse proxy, tệp tĩnh | Thấp | Chỉ chuyển tiếp, không chứa dữ liệu |
| Z2 Ứng dụng | API Server, Cast Gateway | Trung bình | Dịch vụ; tài khoản máy riêng |
| Z3 Dữ liệu | PostgreSQL, Parquet | Cao | Chỉ dịch vụ được cấp vai trò DB tương ứng |
| Z4 Cô lập kiểm đếm | Tally Worker và các phần khóa của người giữ khóa | Rất cao | Chỉ qua quy trình phê duyệt và nạp khóa |
| Z5 Ngoại vi tùy chọn | Mạng blockchain riêng, email, SSO | Bên thứ ba | Chỉ nhận dữ liệu đã được lọc theo chính sách |

### 4.5 Sơ đồ triển khai

```mermaid
flowchart LR
  subgraph Internet["Internet và mạng sinh viên"]
    U["Trình duyệt"]
  end

  subgraph DMZ["DMZ"]
    LB["Reverse proxy"]
  end

  subgraph AppNet["Mạng ứng dụng"]
    WEB["Container web - tệp tĩnh"]
    APIC["Container api"]
    CASTC["Container cast-gateway"]
    CVRC["Container cvr-worker"]
    CHC["Container chain-worker, tùy chọn"]
  end

  subgraph IsoNet["Mạng cô lập"]
    TALC["Container tally-worker"]
  end

  subgraph DataNet["Mạng dữ liệu"]
    PGS[("PostgreSQL - 1 cụm, nhiều schema")]
    VOL[("Ổ đĩa chỉ đọc chứa Parquet")]
    BK[("Sao lưu mã hóa")]
  end

  subgraph ChainNet["Mạng blockchain riêng, tùy chọn"]
    N1["Nút Ban tổ chức"]
    N2["Nút Giám sát"]
    N3["Nút đơn vị an toàn thông tin"]
  end

  U --> LB
  LB --> WEB
  LB --> APIC
  LB --> CASTC
  APIC --> PGS
  CASTC --> PGS
  TALC --> PGS
  CVRC --> PGS
  CVRC --> VOL
  CHC --> PGS
  CHC --> N1
  N1 --- N2
  N2 --- N3
  N3 --- N1
  PGS --> BK
```

| Môi trường | Mục đích | Ghi chú |
|---|---|---|
| dev | Phát triển | Hardhat node cục bộ; dataset mẫu nhỏ (vài quận) |
| test | Kiểm thử tự động, kiểm thử tải | Dữ liệu giả lập, dataset đầy đủ cho kiểm thử engine |
| staging | Diễn tập bầu cử, diễn tập khôi phục (FR-ADM-03) | Giống production, không dùng dữ liệu thật |
| production | Bầu cử thật | Tách vật lý khỏi CVR Lab nếu có thể (khuyến nghị) |

### 4.6 Cấu trúc kho mã (monorepo) dự kiến

```text
actvn-evoting/
  apps/
    web/              React + TypeScript + Vite + Tailwind
    api/              Express: các module nghiệp vụ
    cast-gateway/     Cổng nộp phiếu ẩn danh
    tally-worker/     Giải mã và kiểm đếm, cô lập
    cvr-worker/       Nạp, chuẩn hóa, đối soát, phân tích dataset
    chain-worker/     Đẩy mã băm lên mạng riêng (tùy chọn)
  packages/
    shared/           Kiểu dữ liệu, lược đồ kiểm tra đầu vào dùng chung FE và BE
    tally-core/       Engine kiểm đếm thuần hàm, dùng chung Election Mode và CVR Lab
    crypto/           Gói mật mã dùng chung (bọc thư viện đã được kiểm định)
    audit-verifier/   Công cụ xác minh độc lập (CLI), phát hành công khai
  contracts/          Hardhat + Solidity (tùy chọn)
  prisma/             Lược đồ Prisma theo schema, di trú, SQL thuần cho phần Prisma chưa hỗ trợ
  docs/               ARCHITECTURE.md, ADR, OpenAPI
```

---

## 5. Frontend

### 5.1 Nguyên tắc

- **SPA React + TypeScript (chế độ strict), Vite**; Tailwind CSS với bộ token màu, cỡ chữ, khoảng cách thống nhất, hỗ trợ giao diện sáng và tối.
- **Thiết kế mobile-first** (NFR-USA-01); mọi màn hình của Voter dùng được trên điện thoại.
- **Giao diện tiếng Việt mặc định**, tách chuỗi văn bản để có thể thêm ngôn ngữ (P3).
- **Frontend không chứa quy tắc nghiệp vụ**: quy tắc (số lựa chọn tối đa, phiếu hợp lệ) đến từ cấu hình cuộc bầu cử do API trả về, kiểm tra bằng lược đồ dùng chung với backend. Backend luôn kiểm tra lại.
- **Bảo mật trình duyệt**: Content Security Policy chặt, không dùng script ngoài, token phiên nằm trong cookie HttpOnly (không đọc được từ JavaScript), chống clickjacking.
- **Khả năng tiếp cận**: điều hướng bằng bàn phím, độ tương phản, nhãn cho trình đọc màn hình (NFR-USA-03).

### 5.2 Cổng giao diện theo vai trò

| Cổng | Người dùng | Màn hình chính | Yêu cầu PRD |
|---|---|---|---|
| Voter | Sinh viên | Đăng nhập; danh sách cuộc bầu cử của tôi; thông tin ứng viên; chọn và xem lại; nộp phiếu; biên nhận; xem kết quả | FR-BAL-01 đến 07, FR-RES-02 |
| Committee | Ban tổ chức | Tạo cuộc bầu cử; tham số quy chế; nhập danh sách cử tri và ứng viên; đề nghị khóa; mở và đóng; theo dõi tham gia; đề nghị kiểm đếm; lập biên bản; công bố | FR-ELE, FR-VTR, FR-CND, FR-CNT, FR-RES |
| Supervisor | Giám sát viên | Xem cấu hình đã khóa; phê duyệt; theo dõi; nhật ký; kiểm tra toàn vẹn; ghi nhận kiến nghị | FR-AUD, các bước phê duyệt |
| Admin | Quản trị | Tài khoản và vai trò; cấu hình hệ thống; sao lưu; giám sát hệ thống; lưu trữ | FR-ADM, FR-AUTH |
| Lab | Người chạy dataset | Danh mục dataset; chạy nạp và chuẩn hóa; báo cáo đối soát; kiểm tra riêng tư; phân tích; chạy kiểm đếm lại trên dữ liệu CVR; xuất báo cáo | Mục 14 |
| Verify (công khai) | Bất kỳ ai có biên nhận | Kiểm tra biên nhận trong cây Merkle; tải bản CVR ẩn danh và mã băm | FR-BAL-10 (P2), Mục 12 |

### 5.3 Tổ chức mã frontend

| Thành phần | Lựa chọn | Lý do |
|---|---|---|
| Cấu trúc | Thư mục theo tính năng (feature) và theo cổng | Tách rõ vai trò, tránh trộn mã giữa các cổng |
| Định tuyến | React Router với cổng bảo vệ theo vai trò | Đơn giản, phổ biến |
| Lấy dữ liệu | TanStack Query | Cache, thử lại, trạng thái tải; hợp với API REST |
| Biểu mẫu và kiểm tra | Lược đồ dùng chung (Zod) trong `packages/shared` | Một nguồn sự thật cho FE và BE |
| Trạng thái toàn cục | Tối thiểu (phiên, giao diện); phần còn lại dùng cache của TanStack Query | Tránh phức tạp |
| Biểu đồ trong Lab | Thư viện biểu đồ nhẹ | Hiển thị đếm và bảng chéo |
| Kiểm thử | Vitest, Testing Library, Playwright | Đơn vị, thành phần và E2E |

### 5.4 Mật mã phía client (rất quan trọng cho bí mật phiếu)

Trình duyệt thực hiện ba việc mà máy chủ không được thấy:

1. **Tạo token ngẫu nhiên và làm mù (blind) token** để xin credential (Mục 11.3).
2. **Mã hóa lựa chọn** bằng khóa công khai của cuộc bầu cử trước khi gửi (Mục 11.4).
3. **Lưu tạm token và phiếu đã mã hóa** (IndexedDB) để gửi lại an toàn khi mất mạng mà không thể tạo hai phiếu (FR-BAL-07).

Yêu cầu kiến trúc cho phần này:

- Dùng **Web Crypto API** và thư viện mật mã đã được kiểm định; **không tự cài đặt thuật toán** [CẦN KIỂM TRA thư viện khi hiện thực].
- Mã JavaScript mật mã được phát hành kèm mã băm có thể kiểm tra (Subresource Integrity), phiên bản đóng băng trong suốt kỳ bầu cử.
- Hiển thị cho cử tri mã băm của phiếu đã mã hóa trong biên nhận để họ kiểm tra sau (không lộ nội dung).

### 5.5 Giao diện CVR Lab

| Màn hình | Chức năng |
|---|---|
| Danh mục dataset | Liệt kê bang, quận có trong kho Parquet, phiên bản, mã băm, trạng thái đã nạp |
| Chạy nạp và chuẩn hóa | Chọn phạm vi (bang, quận), xem tiến độ, xem cảnh báo (ghép phiếu, tên lạ) |
| Đối soát | Bảng độ lệch theo quận và ứng viên, bộ lọc đạt hoặc không đạt, nguyên nhân lệch, ghi chú |
| Riêng tư | Danh sách nhóm có nguy cơ *revealed*, xem trước kết quả gộp nhóm |
| Kiểm đếm lại | Chạy Tally Engine trên dữ liệu CVR, so kết quả với tham chiếu |
| Phân tích | Đếm theo chức vụ, tỷ lệ bỏ trống và quá số, chia phiếu, bảng chéo, xuất CSV |
| Báo cáo chạy | Tham số, phiên bản mã, mã băm đầu vào, kết quả, tải về |

---

## 6. Backend và các module nghiệp vụ

### 6.1 Sơ đồ module và phụ thuộc

```mermaid
flowchart TB
  subgraph Platform["Nền tảng dùng chung"]
    CFG["config"]
    LOG["logging và tracing"]
    ERR["error và validation"]
    DBK["db - các client Prisma theo schema"]
    QUE["jobs - hàng đợi"]
  end

  subgraph Identity["Danh tính và quyền"]
    AUTH["auth"]
    USR["users"]
    RBAC["access - vai trò và chính sách"]
    APPR["approvals - phê duyệt nhiều bên"]
  end

  subgraph Election["Nghiệp vụ bầu cử"]
    ELE["elections"]
    CND["candidates"]
    ROLL["voter-roll"]
    CRED["credentials - cấp credential ẩn danh"]
    BAL["ballots - nhận phiếu, kho phiếu"]
    KEYS["keys - nghi thức khóa, người giữ khóa"]
    CNT["tally - điều phối kiểm đếm"]
    RES["results - kết quả, biên bản"]
  end

  subgraph Assurance["Đảm bảo"]
    AUD["audit - chuỗi băm"]
    VER["verification - Merkle, biên nhận"]
    CHN["chain-gateway - tùy chọn"]
    NTF["notifications"]
  end

  subgraph Lab["CVR Lab"]
    CAT["cvr-catalog"]
    ING["cvr-ingest"]
    NRM["cvr-normalize và cvr-fragment"]
    VAL["cvr-validate và cvr-crosswalk"]
    PRV["cvr-privacy"]
    ANA["cvr-analytics"]
    REP["cvr-report"]
  end

  CORE["packages/tally-core"]

  AUTH --> USR
  AUTH --> RBAC
  ELE --> APPR
  ELE --> CND
  ELE --> ROLL
  CRED --> ROLL
  CRED --> KEYS
  BAL --> KEYS
  BAL --> VER
  CNT --> KEYS
  CNT --> CORE
  CNT --> RES
  RES --> APPR
  ELE --> AUD
  CRED --> AUD
  BAL --> AUD
  CNT --> AUD
  RES --> AUD
  AUD --> CHN
  VER --> CHN
  ING --> NRM
  NRM --> VAL
  VAL --> PRV
  ING --> CAT
  ANA --> CORE
  VAL --> CORE
  REP --> VAL
  REP --> ANA
```

### 6.2 Trách nhiệm từng module

| Module | Trách nhiệm | Không được làm | Dữ liệu sở hữu | FR chính |
|---|---|---|---|---|
| `auth` | Đăng nhập, phiên, khóa tài khoản, MFA, tích hợp SSO (tùy chọn) | Quyết định quyền nghiệp vụ | Phiên, yếu tố xác thực | FR-AUTH-01, 04, 05 |
| `users` | Hồ sơ tài khoản | Lưu danh sách cử tri của cuộc bầu cử | Người dùng | FR-ADM-01 |
| `access` | Vai trò theo cuộc bầu cử, chính sách phân tách nhiệm vụ | Thực hiện thao tác nghiệp vụ | Phân công vai trò | FR-AUTH-02, 03 |
| `approvals` | Luồng đề nghị và phê duyệt nhiều bên cho khóa cấu hình, mở kiểm đếm, công bố, gia hạn, kiểm đếm lại | Tự phê duyệt thay người | Yêu cầu và quyết định phê duyệt | FR-ELE-04, FR-CNT-03, FR-RES-02 |
| `elections` | Cuộc bầu cử, tham số quy chế, máy trạng thái, khóa và bản chụp cấu hình | Xem phiếu | Cuộc bầu cử, cấu hình, bản chụp | FR-ELE-01 đến 06 |
| `candidates` | Hồ sơ ứng viên, thứ tự hiển thị | Sửa sau khi chốt | Ứng viên | FR-CND-01 đến 03 |
| `voter-roll` | Danh sách cử tri theo cuộc bầu cử, kiểm tra lỗi nhập, điều chỉnh có kiểm soát | Biết cử tri chọn ai | Danh sách cử tri | FR-VTR-01 đến 04 |
| `credentials` | Kiểm tra tư cách, cấp credential ẩn danh đúng một lần | Lưu token của cử tri | Bản ghi đã cấp credential | FR-BAL-01, 05 |
| `ballots` | Nhận phiếu mã hóa, kiểm tra credential, chặn dùng lại, trả biên nhận | Giải mã phiếu; biết cử tri | Kho phiếu mã hóa, token đã dùng | FR-BAL-03 đến 07 |
| `keys` | Nghi thức tạo khóa, chia khóa ngưỡng, theo dõi người giữ khóa (không giữ khóa riêng) | Lưu khóa riêng ở dạng đầy đủ | Metadata khóa, khóa công khai | NFR-SEC-06 |
| `tally` | Đóng phiếu, đối soát, điều phối Tally Worker, xác định kết quả theo tham số | Tự quyết khi đồng phiếu hoặc thiếu ngưỡng (BR-16) | Lần chạy kiểm đếm | FR-CNT-01 đến 07 |
| `results` | Kết quả sơ bộ, công bố, biên bản, báo cáo thống kê | Sửa kết quả đã công bố | Kết quả, biên bản | FR-RES-01 đến 04 |
| `audit` | Nhật ký chuỗi băm, kiểm tra toàn vẹn, ghi nhận kiến nghị | Cho sửa hoặc xóa | Nhật ký kiểm toán | FR-AUD-01 đến 04 |
| `verification` | Cây Merkle kho phiếu, chứng minh có mặt, công cụ xác minh | Tiết lộ nội dung phiếu | Gốc Merkle theo mốc | FR-BAL-10, FR-AUD-03 |
| `chain-gateway` | Đưa mã băm vào hộp thư gửi (outbox), đọc lại để đối chiếu | Gửi định danh hoặc lựa chọn phiếu | Hộp thư outbox, mã giao dịch | Mục 13 |
| `notifications` | Thông báo email hoặc trong ứng dụng | Chứa thông tin lựa chọn phiếu | Hàng đợi thông báo | FR-ELE-05 |
| `cvr-*` | Toàn bộ chức năng CVR Lab (Mục 14) | Ghi vào schema bầu cử thật | Schema `cvr` | Mục 14 |

### 6.3 Quy tắc phân lớp trong mỗi module

1. Lớp **giao diện** (controller): chỉ kiểm tra đầu vào, gọi dịch vụ, định dạng đầu ra.
2. Lớp **dịch vụ** (use case): chứa luồng nghiệp vụ, gọi chính sách quyền, mở giao dịch DB.
3. Lớp **miền** (domain): quy tắc thuần, không phụ thuộc Express hay Prisma; `tally-core` là phần miền dùng chung.
4. Lớp **truy cập dữ liệu** (repository): bọc Prisma hoặc SQL thuần; mỗi module chỉ truy cập schema của mình.
5. **Module không gọi trực tiếp bảng của module khác**; chỉ gọi qua giao diện dịch vụ đã công bố. Quy tắc này được kiểm tra tự động trong CI.
6. Mọi thay đổi trạng thái quan trọng đều **ghi sự kiện kiểm toán trong cùng giao dịch** với thay đổi đó.

### 6.4 Tally Engine (`packages/tally-core`)

Engine là **hàm thuần, xác định (deterministic)**: cùng tập phiếu và cùng tham số cho cùng kết quả, không đọc đồng hồ, không đọc ngẫu nhiên, không gọi mạng. Nhờ vậy dùng được cho cả bầu cử thật lẫn CVR Lab, và cho phép người ngoài chạy lại để kiểm chứng.

| Thành phần | Mô tả |
|---|---|
| Nguồn phiếu (BallotSource) | Giao diện trừu tượng trả về luồng phiếu. Hai bản cài đặt: nguồn từ kho phiếu đã giải mã (Election Mode) và nguồn từ Parquet hoặc bảng `cvr` (CVR Lab) |
| Định nghĩa cuộc bầu (ContestDefinition) | Số ghế, số lựa chọn tối đa và tối thiểu, loại lựa chọn đặc biệt được phép |
| Quy tắc phiếu hợp lệ | Tham số theo BR-14; phân loại: hợp lệ, trống (undervote), quá số (overvote), ghi tay, không hợp lệ khác |
| Quy tắc xác định trúng cử | Tham số theo BR-15: đa số tương đối nhiều ghế, ngưỡng phần trăm, ngưỡng tham gia; kết quả là danh sách trúng cử **hoặc trạng thái cần quyết định** |
| Xử lý đồng phiếu | Không tự quyết: trả trạng thái `CAN_QUYET_DINH` kèm các ứng viên đồng hạng (BR-16, FR-CNT-06) |
| Đầu ra | Tổng theo ứng viên, theo đơn vị, tổng hợp đối soát (hợp lệ + trống + quá số + ghi tay = tổng phiếu), mã băm của kết quả |
| Kiểm thử | Kiểm thử bằng bộ dữ liệu vàng (golden) tạo từ CVR 2020 và từ bộ giả lập Học viện |

### 6.5 Máy trạng thái cuộc bầu cử

```mermaid
stateDiagram-v2
  [*] --> NHAP
  state "Bản nháp" as NHAP
  state "Đã khóa cấu hình" as KHOA
  state "Đang mở" as MO
  state "Đã đóng" as DONG
  state "Đang kiểm đếm" as DEM
  state "Chờ công bố" as CHO
  state "Đã công bố" as CB
  state "Đã lưu trữ" as LT
  state "Đã hủy" as HUY

  NHAP --> KHOA : Committee đề nghị, Supervisor phê duyệt
  KHOA --> NHAP : Supervisor từ chối khi chưa mở
  KHOA --> MO : đến giờ mở hoặc Committee mở
  MO --> DONG : hết giờ tự động hoặc Committee đóng
  MO --> MO : gia hạn có phê duyệt
  DONG --> DEM : đối soát khớp và đủ phê duyệt hai bên và đủ người giữ khóa
  DEM --> CHO : kiểm đếm xong
  DEM --> DONG : lỗi, dừng và giữ nguyên dữ liệu
  CHO --> CB : Committee đề nghị, Supervisor phê duyệt
  CB --> LT : lưu trữ chỉ đọc
  NHAP --> HUY : hủy có phê duyệt
  KHOA --> HUY : hủy có phê duyệt
  MO --> HUY : hủy có phê duyệt
```

| Chuyển trạng thái | Điều kiện bảo vệ (guard) | Sự kiện kiểm toán |
|---|---|---|
| Nháp sang Khóa | Mọi tham số bắt buộc đã điền; danh sách cử tri và ứng viên đã qua kiểm tra; khóa công khai của cuộc bầu cử đã được tạo qua nghi thức; hai bên phê duyệt | `ELECTION_LOCKED` kèm mã băm cấu hình |
| Khóa sang Mở | Tới giờ mở; bản chụp cấu hình khớp mã băm | `ELECTION_OPENED` |
| Mở sang Đóng | Tới giờ đóng hoặc đóng có phê duyệt | `ELECTION_CLOSED` kèm tổng phiếu và gốc Merkle |
| Đóng sang Đếm | Đối soát khớp (hoặc lệch đã xử lý có ghi nhận); Committee và Supervisor cùng phê duyệt; đủ phần khóa của người giữ khóa nạp vào Tally Worker | `TALLY_STARTED` |
| Đếm sang Chờ | Kết quả sinh ra và mã băm lưu | `TALLY_COMPLETED` kèm mã băm kết quả |
| Chờ sang Công bố | Hai bên phê duyệt; kiến nghị chưa giải quyết được xử lý theo quy chế [CẦN XÁC NHẬN] | `RESULT_PUBLISHED` |

### 6.6 Tác vụ nền

| Tác vụ | Tiến trình | Mô tả |
|---|---|---|
| Kiểm đếm | `tally-worker` | Nhận lệnh từ `tally`, đọc phiếu mã hóa, giải mã trong bộ nhớ, chạy Tally Engine, ghi kết quả |
| Nạp và chuẩn hóa CVR | `cvr-worker` | Theo bang hoặc quận; có thể tạm dừng và chạy lại |
| Đối soát và phân tích CVR | `cvr-worker` | Truy vấn cột trên Parquet, ghi kết quả tổng hợp vào `cvr` |
| Neo mã băm lên blockchain | `chain-worker` | Đọc outbox, gửi giao dịch, ghi lại mã giao dịch; lỗi không ảnh hưởng cuộc bầu cử |
| Kiểm tra toàn vẹn định kỳ | `api` (lịch) | Tính lại chuỗi băm và gốc Merkle, cảnh báo khi lệch (FR-AUD-03) |
| Sao lưu | Hạ tầng | Theo FR-ADM-03 |

Hàng đợi dùng **PostgreSQL** (schema `jobs`) để không thêm thành phần hạ tầng [CẦN KIỂM TRA thư viện hàng đợi phù hợp khi hiện thực].

---

## 7. Mô hình dữ liệu (mức khái niệm)

Phần này mô tả thực thể và quan hệ. Lược đồ Prisma chi tiết thuộc giai đoạn hiện thực.

### 7.1 Tách schema và vai trò cơ sở dữ liệu

Một cụm PostgreSQL, **nhiều schema, mỗi schema có vai trò DB riêng**. Vai trò chạy ứng dụng không có quyền DDL; di trú dùng vai trò `migrator` riêng.

| Schema | Nội dung | Vai trò ghi | Vai trò đọc | Ghi chú |
|---|---|---|---|---|
| `core` | Người dùng, phân công vai trò, cuộc bầu cử, cuộc bầu (contest), ứng viên, phê duyệt, bản chụp cấu hình, lần chạy kiểm đếm, kết quả, metadata người giữ khóa | `app_core` (API); `app_tally` chỉ ghi bảng kết quả | `app_core`, `app_tally` | Không chứa phiếu, không chứa liên kết cử tri với phiếu |
| `registry` | Danh sách cử tri theo cuộc bầu cử, bản ghi **đã cấp credential** (không có token) | `app_registry` (module `credentials`, `voter-roll`) | `app_registry` | `Cast Gateway` và `Tally Worker` **không có quyền** |
| `ballotbox` | Phiếu mã hóa, token đã dùng (băm), điểm kiểm Merkle | `app_cast` (chỉ thêm) | `app_cast`, `app_tally` (chỉ đọc), `app_verify` (đọc mã băm) | API **không có quyền** ghi hay đọc; không khóa ngoại sang `registry` |
| `audit` | Sự kiện kiểm toán chuỗi băm, điểm kiểm chữ ký | `app_audit_writer` (chỉ thêm) | `app_audit_reader` | Không UPDATE, không DELETE kể cả với vai trò ghi |
| `cvr` | Danh mục dataset, lần chạy, tổng hợp, đối soát, kết quả tham chiếu, phát hiện riêng tư, (tùy chọn) phiếu CVR đã nạp | `app_cvr` | `app_cvr`, `app_core` (đọc báo cáo) | Hoàn toàn tách khỏi bầu cử thật |
| `jobs` | Hàng đợi công việc | `app_jobs` | `app_jobs` | Chỉ chứa mã tham chiếu, không chứa dữ liệu nhạy cảm |

Hệ quả bảo mật: người có quyền `app_core` (API) có thể biết **ai đã được cấp credential** nhưng **không đọc được phiếu**; người có quyền `app_cast` có thể thấy **phiếu mã hóa** nhưng **không biết ai nộp**. Muốn nối hai phía phải phá cả hai ranh giới và còn phải có khóa giải mã (Mục 11).

### 7.2 Sơ đồ thực thể – Election Mode

```mermaid
erDiagram
  USER ||--o{ ROLE_ASSIGNMENT : "được gán"
  ELECTION ||--o{ ROLE_ASSIGNMENT : "có"
  ELECTION ||--o{ CONTEST : "gồm"
  CONTEST ||--o{ CANDIDATE : "có"
  ELECTION ||--o{ APPROVAL : "cần"
  ELECTION ||--o{ CONFIG_SNAPSHOT : "được chụp"
  ELECTION ||--o{ KEY_HOLDER : "có người giữ khóa"
  ELECTION ||--o{ TALLY_RUN : "có lần chạy"
  TALLY_RUN ||--o{ TALLY_RESULT : "sinh ra"
  ELECTION ||--o{ VOTER_ROLL_ENTRY : "có cử tri"
  VOTER_ROLL_ENTRY ||--o| CREDENTIAL_ISSUANCE : "được cấp một lần"
  ELECTION ||--o{ BALLOT : "nhận"
  BALLOT ||--|| SPENT_TOKEN : "gắn với"
  ELECTION ||--o{ MERKLE_CHECKPOINT : "có điểm kiểm"
  ELECTION ||--o{ AUDIT_EVENT : "ghi"
  ELECTION ||--o{ CHAIN_ANCHOR : "được neo"

  USER {
    uuid id PK
    string email
    string status
  }
  ELECTION {
    uuid id PK
    string type
    string state
    datetime open_at
    datetime close_at
    string config_hash
    string public_key
  }
  CONTEST {
    uuid id PK
    uuid election_id FK
    int seats
    int max_selections
    json rule_params
  }
  VOTER_ROLL_ENTRY {
    uuid id PK
    uuid election_id FK
    string voter_ref
    string unit
  }
  CREDENTIAL_ISSUANCE {
    uuid voter_roll_entry_id FK
    datetime issued_bucket
  }
  BALLOT {
    uuid id PK
    uuid election_id
    bytes ciphertext
    string ciphertext_hash
    datetime received_bucket
  }
  SPENT_TOKEN {
    string token_hash PK
  }
  AUDIT_EVENT {
    bigint seq PK
    string type
    string prev_hash
    string record_hash
  }
```

Ghi chú quan trọng:

- `BALLOT.election_id` là tham chiếu mềm, **không có khóa ngoại** sang `core` và **không có quan hệ nào** tới `VOTER_ROLL_ENTRY`. Đây là cố ý.
- `CREDENTIAL_ISSUANCE` ghi **mốc thời gian đã làm tròn theo khoảng** (`issued_bucket`), không ghi giờ chính xác, để giảm tương quan với `received_bucket` của phiếu.
- `SPENT_TOKEN.token_hash` có ràng buộc duy nhất: đây là cơ chế chặn dùng credential hai lần ở cấp cơ sở dữ liệu (FR-BAL-05).
- `CREDENTIAL_ISSUANCE` có ràng buộc duy nhất theo cử tri trong cuộc bầu cử: chặn cấp hai lần (BR-03).

### 7.3 Sơ đồ thực thể – CVR Lab

```mermaid
erDiagram
  CVR_DATASET ||--o{ CVR_IMPORT_RUN : "có lần chạy"
  CVR_DATASET ||--o{ CVR_CONTEST : "gồm"
  CVR_CONTEST ||--o{ CVR_CANDIDATE : "có"
  CVR_IMPORT_RUN ||--o{ CVR_COUNTY_STATUS : "theo quận"
  CVR_IMPORT_RUN ||--o{ CVR_TALLY : "sinh ra"
  CVR_IMPORT_RUN ||--o{ CVR_VALIDATION : "đối soát"
  CVR_IMPORT_RUN ||--o{ CVR_PRIVACY_FINDING : "kiểm tra riêng tư"
  CVR_IMPORT_RUN ||--o{ CVR_ANALYTIC_RESULT : "phân tích"
  CVR_REFERENCE_RESULT ||--o{ CVR_VALIDATION : "được so với"
  CVR_IMPORT_RUN ||--o{ CVR_BALLOT_CHOICE : "nạp tùy chọn"

  CVR_DATASET {
    uuid id PK
    string doi
    string version
    string source_hash
  }
  CVR_IMPORT_RUN {
    uuid id PK
    string scope
    json params
    string code_version
    string input_hash
    string status
  }
  CVR_COUNTY_STATUS {
    string state
    string county
    int ballots
    int fragments_merged
    int fragments_unmerged
    string status
  }
  CVR_VALIDATION {
    string state
    string county
    string candidate
    int cvr_votes
    int official_votes
    float discrepancy
    string cause
  }
  CVR_PRIVACY_FINDING {
    string state
    string county
    string precinct
    string ballot_style
    int group_size
    string action
  }
  CVR_BALLOT_CHOICE {
    string state
    string county
    int cvr_id
    int contest_id
    int candidate_id
    string selection_kind
  }
```

`CVR_BALLOT_CHOICE` là bảng tùy chọn (chỉ nạp cho phạm vi cần chạy lại engine). Dùng khóa số nguyên (contest, candidate) thay vì chuỗi để giảm dung lượng (Mục 14.4).

### 7.4 Ghi chú về Prisma ORM

| Vấn đề | Cách xử lý |
|---|---|
| Nhiều schema và vai trò DB khác nhau | Dùng hỗ trợ đa schema của Prisma; **sinh nhiều Prisma Client** (một cho mỗi vai trò, mỗi client dùng một chuỗi kết nối riêng) để API không thể truy vấn `ballotbox` ngay cả khi có lỗi lập trình [CẦN KIỂM TRA hỗ trợ đa schema ở phiên bản Prisma được chọn] |
| Ràng buộc duy nhất, khóa ngoại | Khai báo trong lược đồ Prisma |
| Bảng chỉ thêm, kích hoạt chuỗi băm, phân vùng bảng, quyền theo cột | **SQL thuần** trong di trú, được xem xét như mã (Prisma không mô hình hóa trigger, phân vùng) |
| Nạp hàng chục triệu dòng | **Không dùng Prisma.** Dùng `COPY` (qua kết nối cấp thấp) hoặc DuckDB (Mục 14.4) |
| Giao dịch | Giao dịch tương tác của Prisma cho luồng nghiệp vụ; giao dịch cấp cao hơn dùng mức cô lập SERIALIZABLE cho cấp credential [CẦN KIỂM TRA hiệu năng ở tải 500 phiên] |

---

## 8. Luồng giao tiếp API

### 8.1 Nguyên tắc API

| Chủ đề | Quy ước |
|---|---|
| Phong cách | REST, JSON, tiền tố `/api/v1`; cổng nộp phiếu dùng tiền tố `/cast/v1` |
| Hợp đồng | OpenAPI 3, viết trước (contract-first); sinh kiểu TypeScript cho frontend |
| Xác thực | API chính: cookie phiên HttpOnly, SameSite=Strict, kèm mã chống CSRF cho thao tác ghi. Cast Gateway: **không cookie**, xác thực bằng credential (token và chữ ký) |
| Phân quyền | Kiểm tra ở middleware theo vai trò **trong cuộc bầu cử** đó (Mục 10) |
| Lỗi | Định dạng Problem Details (RFC 9457): `type`, `title`, `status`, `detail`, `instance`, kèm mã lỗi nghiệp vụ |
| Idempotency | Nộp phiếu: idempotent theo mã băm phiếu mã hóa; thao tác phê duyệt: idempotent theo khóa phê duyệt; thao tác khác quan trọng nhận `Idempotency-Key` |
| Đồng thời | Cấu hình cuộc bầu cử có `version` (khóa lạc quan); từ chối ghi chồng |
| Phân trang | Theo con trỏ (cursor), mặc định 50 dòng, tối đa 200 |
| Tác vụ dài | Trả `202 Accepted` và tài nguyên `job`; tiến độ qua truy vấn hoặc luồng sự kiện (SSE) |
| Giới hạn tần suất | Theo tài khoản, theo IP với API chính; Cast Gateway giới hạn theo kết nối và **không lưu IP** |
| Truy vết | `X-Request-Id` ở mọi yêu cầu; nhật ký ứng dụng không chứa thông tin lựa chọn phiếu |

### 8.2 Luồng đăng nhập

```mermaid
sequenceDiagram
  autonumber
  actor U as Người dùng
  participant B as Trình duyệt
  participant API as API Server
  participant PGC as schema core
  participant AUD as schema audit

  U->>B: Nhập thông tin đăng nhập
  B->>API: POST /api/v1/auth/login
  API->>PGC: Kiểm tra tài khoản, trạng thái khóa, băm mật khẩu
  alt Hợp lệ
    API->>API: Nếu vai trò cần MFA thì yêu cầu yếu tố thứ hai
    API->>PGC: Tạo phiên phía máy chủ
    API->>AUD: Ghi LOGIN_SUCCESS
    API-->>B: Cookie phiên HttpOnly và thông tin vai trò
  else Sai thông tin
    API->>PGC: Tăng bộ đếm sai
    API->>AUD: Ghi LOGIN_FAILED
    API-->>B: 401 thông báo chung
  end
```

### 8.3 Luồng thiết lập và khóa cấu hình (phê duyệt hai bên)

```mermaid
sequenceDiagram
  autonumber
  actor CM as Election Committee
  actor SV as Election Supervisor
  participant API as API Server
  participant PGC as schema core
  participant AUD as schema audit
  participant OBX as outbox chain

  CM->>API: POST /elections, PUT /elections/:id/config
  CM->>API: POST /elections/:id/voters/imports, POST /elections/:id/candidates
  CM->>API: POST /elections/:id/approvals với loại LOCK_CONFIG (đề nghị)
  API->>PGC: Kiểm tra tham số bắt buộc, lỗi danh sách, khóa công khai đã có
  API-->>CM: Bản xem trước tổng hợp cấu hình
  SV->>API: GET /elections/:id/config-preview
  SV->>API: POST /elections/:id/approvals/:aid/decision (APPROVE hoặc REJECT)
  alt Phê duyệt
    API->>PGC: Giao dịch: tạo bản chụp, tính mã băm, đổi trạng thái KHOA
    API->>AUD: Ghi ELECTION_LOCKED kèm mã băm cấu hình
    API->>OBX: Xếp hàng neo mã băm (nếu bật blockchain)
    API-->>SV: 200 OK
  else Từ chối
    API->>AUD: Ghi APPROVAL_REJECTED kèm lý do
    API-->>SV: 200 OK, cuộc bầu cử vẫn ở trạng thái Bản nháp
  end
```

### 8.4 Luồng bỏ phiếu (credential ẩn danh và nộp phiếu)

Đây là luồng quan trọng nhất của hệ thống. Chi tiết lý do ở Mục 11.

```mermaid
sequenceDiagram
  autonumber
  actor V as Voter
  participant B as Trình duyệt
  participant API as API Server
  participant REG as schema registry
  participant CG as Cast Gateway
  participant KP as schema ballotbox
  participant AUD as schema audit

  V->>B: Chọn ứng viên rồi bấm xác nhận nộp
  B->>B: Tạo token ngẫu nhiên t và làm mù thành m
  B->>API: POST /elections/:id/credentials với m, có phiên đăng nhập
  API->>REG: Giao dịch: kiểm tra tư cách và chưa cấp, đánh dấu đã cấp
  REG-->>API: OK, ràng buộc duy nhất chặn cấp lần hai
  API->>API: Ký mù m bằng khóa ký của cuộc bầu cử
  API->>AUD: Ghi CREDENTIAL_ISSUED, không có t, mốc thời gian thô
  API-->>B: Chữ ký mù
  B->>B: Gỡ mù để có chữ ký s của t, lưu t và s vào IndexedDB
  B->>B: Mã hóa lựa chọn bằng khóa công khai thành c, tính băm h của c
  Note over B,CG: Từ đây không phiên, không cookie, không định danh
  B->>CG: POST /cast/v1/ballots với t, s, c
  CG->>CG: Kiểm tra chữ ký s cho t, cuộc bầu cử đang mở
  CG->>KP: Giao dịch: chèn token đã dùng, chèn phiếu mã hóa c
  KP-->>CG: OK, ràng buộc duy nhất chặn dùng lại token
  CG->>AUD: Ghi lô BALLOT_BATCH_ACCEPTED theo khoảng thời gian
  CG-->>B: Biên nhận ký bởi hệ thống, gồm h và mốc thời gian thô
  B-->>V: Hiển thị đã nộp phiếu và mã biên nhận
```

Xử lý lỗi (FR-BAL-07):

| Tình huống | Hành vi |
|---|---|
| Mất mạng sau bước 8 | Trình duyệt giữ t, s, c trong IndexedDB; thử lại gửi **cùng** t, s, c. Lần gửi lặp trả biên nhận cũ (idempotent theo băm h), không tạo phiếu thứ hai |
| Đóng trình duyệt giữa chừng, mở lại **cùng thiết bị** | Giao diện đọc IndexedDB và tự hoàn tất nộp |
| Mở lại ở **thiết bị khác** khi đã cấp credential nhưng chưa nộp | Hệ thống chỉ biết cử tri **đã được cấp credential**; hiển thị trạng thái "đang chờ hoàn tất" và hướng dẫn liên hệ Ban tổ chức. Quy trình cấp lại là ngoại lệ có phê duyệt hai bên, ghi nhật ký, tăng bộ đếm công khai [CẦN XÁC NHẬN chính sách] |
| Hết giờ trong lúc nộp | Cast Gateway từ chối theo quy tắc GĐ-17 của PRD |

> **Điều chỉnh diễn giải FR-CNT-02.** PRD viết "số phiếu bằng số cử tri được đánh dấu đã bỏ phiếu". Với thiết kế bí mật phiếu bằng credential ẩn danh, hệ thống đếm được *số credential đã cấp* và *số phiếu đã nhận* nhưng **cố ý không biết cử tri nào đã nộp**. Quy tắc đối soát trở thành: (1) số phiếu nhận **không lớn hơn** số credential đã cấp; nếu lớn hơn thì chặn kiểm đếm; (2) phần chênh (đã cấp nhưng chưa nộp) được báo cáo thành số liệu, và chỉ cho kiểm đếm khi Supervisor ghi nhận. Đề nghị cập nhật PRD tương ứng.

### 8.5 Luồng đóng phiếu, kiểm đếm và công bố

```mermaid
sequenceDiagram
  autonumber
  actor CM as Election Committee
  actor SV as Election Supervisor
  actor KH as Người giữ khóa
  participant API as API Server
  participant JOB as schema jobs
  participant TW as Tally Worker
  participant KP as schema ballotbox
  participant PGC as schema core
  participant AUD as schema audit

  API->>KP: Đến giờ đóng: chốt kho phiếu, tính gốc Merkle và tổng phiếu
  API->>AUD: Ghi ELECTION_CLOSED kèm gốc Merkle
  API->>API: Đối soát số phiếu với số credential đã cấp
  CM->>API: POST /elections/:id/tally-requests
  SV->>API: POST /elections/:id/approvals/:aid/decision cho TALLY_START
  KH->>TW: Nạp phần khóa qua cổng riêng, mTLS, không đi qua API
  API->>JOB: Đưa lệnh TALLY_START khi đủ phê duyệt
  JOB->>TW: Giao lệnh
  TW->>TW: Kiểm tra đủ ngưỡng phần khóa
  TW->>KP: Đọc phiếu mã hóa theo thứ tự ngẫu nhiên
  TW->>TW: Dựng khóa trong bộ nhớ, giải mã, chạy Tally Engine, xóa khóa
  TW->>PGC: Ghi kết quả, mã băm kết quả, bản CVR ẩn danh đã xáo trộn
  TW->>AUD: Ghi TALLY_COMPLETED kèm mã băm kết quả
  API-->>CM: Kết quả sơ bộ, chỉ Committee và Supervisor xem được
  CM->>API: Đề nghị công bố kèm biên bản
  SV->>API: Phê duyệt công bố
  API->>PGC: Chuyển trạng thái Đã công bố, khóa kết quả
  API->>AUD: Ghi RESULT_PUBLISHED
```

### 8.6 Luồng neo mã băm lên blockchain riêng (tùy chọn)

```mermaid
sequenceDiagram
  autonumber
  participant API as API hoặc Tally Worker
  participant OBX as bảng outbox
  participant CHW as Chain Worker
  participant SC as Hợp đồng thông minh
  participant AUD as schema audit

  API->>OBX: Ghi sự kiện cần neo, chỉ có mã băm và số đếm
  CHW->>OBX: Lấy sự kiện chưa gửi
  CHW->>SC: Gửi giao dịch ghi mã băm
  SC-->>CHW: Xác nhận và sự kiện phát ra
  CHW->>OBX: Đánh dấu đã neo, lưu mã giao dịch
  CHW->>AUD: Ghi CHAIN_ANCHORED
  Note over API,CHW: Nếu mạng blockchain lỗi, outbox giữ lại và thử lại. Cuộc bầu cử không bị chặn
```

### 8.7 Luồng chạy dataset CVR

```mermaid
sequenceDiagram
  autonumber
  actor R as Người chạy CVR
  participant API as API Server
  participant JOB as schema jobs
  participant CW as CVR Worker
  participant PQ as Kho Parquet
  participant PGV as schema cvr

  R->>API: POST /api/v1/lab/runs với phạm vi, ngưỡng, tùy chọn
  API->>JOB: Tạo job
  API-->>R: 202 Accepted và mã run
  JOB->>CW: Giao job
  CW->>PQ: Đọc danh mục, tính mã băm đầu vào
  CW->>CW: Chuẩn hóa, ghép phiếu phân mảnh, phân loại lựa chọn
  CW->>PGV: Ghi trạng thái từng quận và tổng hợp
  CW->>CW: Chạy Tally Engine trên dữ liệu đã chuẩn hóa
  CW->>PGV: Nạp dữ liệu tham chiếu, tính độ lệch theo ứng viên và quận
  CW->>CW: Phát hiện nhóm nguy cơ lộ phiếu, đề xuất gộp nhóm
  CW->>PGV: Ghi báo cáo chạy, phiên bản mã, tham số, mã băm đầu vào
  R->>API: GET /api/v1/lab/runs/:id và /report, theo dõi tiến độ qua SSE
```

---

## 9. Luồng dữ liệu (Data Flow)

### 9.1 DFD mức 1 – Election Mode (có ranh giới tin cậy)

```mermaid
flowchart LR
  V["Voter"]
  CM["Election Committee"]
  SV["Election Supervisor"]
  KH["Người giữ khóa"]

  subgraph TZ_APP["Vùng ứng dụng"]
    P1(["P1 Xác thực và phân quyền"])
    P2(["P2 Quản lý cuộc bầu cử, danh sách, phê duyệt"])
    P3(["P3 Cấp credential ẩn danh"])
    P4(["P4 Nhận phiếu mã hóa - Cast Gateway"])
    P6(["P6 Công bố, biên bản, kiểm toán"])
  end

  subgraph TZ_ISO["Vùng cô lập kiểm đếm"]
    P5(["P5 Giải mã và kiểm đếm - Tally Worker"])
  end

  subgraph TZ_DATA["Vùng dữ liệu"]
    D1[("D1 core")]
    D2[("D2 registry")]
    D3[("D3 ballotbox")]
    D4[("D4 audit")]
  end

  D6[("D6 Blockchain riêng, tùy chọn")]

  V -->|"Thông tin đăng nhập"| P1
  CM -->|"Thông tin đăng nhập"| P1
  SV -->|"Thông tin đăng nhập"| P1
  P1 -->|"Phiên, vai trò"| D1

  CM -->|"Cấu hình, danh sách cử tri, ứng viên"| P2
  SV -->|"Quyết định phê duyệt"| P2
  P2 --> D1
  P2 -->|"Danh sách cử tri - định danh"| D2
  P2 -->|"Sự kiện"| D4

  V -->|"Token đã làm mù - có phiên"| P3
  P3 -->|"Kiểm tra và đánh dấu đã cấp"| D2
  P3 -->|"Chữ ký mù"| V
  P3 -->|"Sự kiện, không có token"| D4

  V -->|"Token, chữ ký, phiếu mã hóa - không phiên"| P4
  P4 -->|"Phiếu mã hóa, băm token"| D3
  P4 -->|"Lô sự kiện, mốc thô"| D4
  P4 -->|"Biên nhận"| V

  KH -->|"Phần khóa, qua cổng riêng"| P5
  D3 -->|"Phiếu mã hóa"| P5
  P5 -->|"Kết quả, mã băm, CVR ẩn danh"| D1
  P5 -->|"Sự kiện"| D4

  D1 -->|"Kết quả đã phê duyệt"| P6
  P6 -->|"Kết quả công bố"| V
  P6 -->|"Biên bản, nhật ký"| SV
  P6 -->|"Chỉ mã băm và số đếm"| D6
  D4 --> P6
```

Điểm cần chú ý:

- Không có luồng nào mang **cả định danh và nội dung phiếu**.
- Luồng P3 mang định danh nhưng **không** mang token rõ (chỉ giá trị đã làm mù).
- Luồng P4 mang phiếu mã hóa và token nhưng **không** mang định danh.
- P5 là nơi duy nhất thấy nội dung phiếu rõ, và **không** có quyền đọc `registry`.

### 9.2 DFD – Pipeline CVR Lab

```mermaid
flowchart LR
  SRC[("Kho Parquet CVR 2020 - chỉ đọc")]
  REF[("Dữ liệu tham chiếu kết quả chính thức")]

  L1(["L1 Danh mục và mã băm đầu vào"])
  L2(["L2 Chuẩn hóa: tên ứng viên, đảng, loại lựa chọn"])
  L3(["L3 Ghép phiếu phân mảnh"])
  L4(["L4 Đối sánh tên đơn vị - crosswalk"])
  L5(["L5 Kiểm đếm bằng Tally Engine"])
  L6(["L6 Đối soát và tính độ lệch"])
  L7(["L7 Kiểm tra nhóm nhỏ, gộp nhóm"])
  L8(["L8 Phân tích: đếm, bỏ trống, chia phiếu, bảng chéo"])
  L9(["L9 Báo cáo chạy"])

  PGV[("schema cvr - tổng hợp, đối soát, báo cáo")]
  UI["Cổng Lab trên React"]

  SRC --> L1
  L1 --> L2
  L2 --> L3
  L3 --> L4
  L4 --> L5
  L5 --> L6
  REF --> L6
  L6 --> L7
  L7 --> L8
  L5 --> PGV
  L6 --> PGV
  L7 --> PGV
  L8 --> PGV
  PGV --> L9
  L9 --> UI
```

### 9.3 Phân loại dữ liệu

| Dữ liệu | Độ nhạy | Nơi lưu | Bảo vệ | Ai truy cập | Lưu giữ |
|---|---|---|---|---|---|
| Tài khoản người dùng | Trung bình | `core` | Băm mật khẩu bằng thuật toán chậm có muối; mã hóa ổ đĩa | Admin, chính chủ | Theo BR-25 [CẦN XÁC NHẬN] |
| Danh sách cử tri | Cao (dữ liệu cá nhân) | `registry` | Mã hóa ổ đĩa và cột định danh; truy cập theo vai trò; ghi nhật ký | Committee (cuộc của mình), module `credentials` | Theo BR-25 |
| Bản ghi đã cấp credential | Cao | `registry` | Mốc thời gian thô; không chứa token | `credentials` | Theo BR-25 |
| Token và chữ ký credential | Rất cao (cho đến khi nộp) | **Chỉ trong trình duyệt** | Không gửi tới máy chủ cho tới lúc nộp qua Cast Gateway | Cử tri | Xóa sau khi nộp thành công |
| Phiếu mã hóa | Cao nhưng đã mã hóa | `ballotbox` | Mã hóa bằng khóa công khai; chỉ thêm; Merkle | `app_cast`, Tally, người xác minh (bản băm) | Theo BR-25 |
| Khóa công khai cuộc bầu cử | Công khai | `core` | Công khai, nằm trong bản chụp cấu hình | Mọi người | Cùng cuộc bầu cử |
| Phần khóa riêng | Tối mật | **Ngoài hệ thống**, ở người giữ khóa | Mã hóa bằng cụm mật khẩu, lưu thiết bị riêng | Từng người giữ khóa | Hủy sau công bố theo quy trình |
| Khóa ký credential | Rất cao | Dịch vụ quản lý khóa hoặc tệp mã hóa [CẦN XÁC NHẬN] | Truy cập chỉ từ module `credentials` | Máy chủ API qua giao diện ký | Hủy sau đóng phiếu |
| Nhật ký kiểm toán | Cao | `audit` | Chuỗi băm, chỉ thêm, điểm kiểm ký | Supervisor, Committee (phạm vi), Admin (kỹ thuật) | Theo BR-25 |
| Kết quả và biên bản | Trung bình | `core` | Khóa sau công bố, mã băm | Theo trạng thái công bố | Lưu trữ |
| CVR ẩn danh sau bầu cử (công bố) | Trung bình | `core` và tệp công bố | Kiểm tra nhóm nhỏ trước khi công bố | Công khai theo cấu hình | Lưu trữ |
| Dataset CVR 2020 | Thấp (công khai, đã xử lý riêng tư) | Kho Parquet, `cvr` | Chỉ đọc, mã băm tệp | Người chạy Lab | Theo giấy phép dataset |
| Mã băm trên blockchain riêng | Thấp | Chuỗi | Chỉ băm và số đếm | Các nút tham gia | Vĩnh viễn trên chuỗi |

---

## 10. Authentication và Authorization

### 10.1 Xác thực (AuthN)

| Chủ đề | Thiết kế | Lý do |
|---|---|---|
| Nguồn danh tính | Tài khoản nội bộ (MVP) và bộ chuyển đổi (adapter) cho đăng nhập một lần của Học viện qua OIDC hoặc SAML (P3) [GĐ-09, CẦN XÁC NHẬN] | PRD chưa xác định nguồn tài khoản; adapter giúp đổi nguồn không đổi nghiệp vụ (FR-AUTH-01 (3)) |
| Mật khẩu | Băm bằng thuật toán chậm, có muối và tham số chi phí (argon2id hoặc tương đương) [CẦN KIỂM TRA thư viện]; chính sách độ dài, chặn mật khẩu phổ biến | Chống lộ cơ sở dữ liệu |
| Phiên | Phiên **phía máy chủ** lưu ở `core`, cookie HttpOnly, Secure, SameSite=Strict; hết hạn khi không hoạt động (đề xuất 15 phút theo FR-AUTH-04); thu hồi được tức thì | Phiên có thể thu hồi, không cần token tự chứa (JWT) cho người dùng cuối |
| Một phiên bỏ phiếu | Cử tri chỉ có một phiên hiệu lực cho một cuộc bầu cử tại một thời điểm (FR-AUTH-04 (3)) | Giảm rủi ro dùng chung tài khoản |
| Khóa tài khoản | Khóa tạm thời sau số lần sai cấu hình được; thông báo lỗi chung (FR-AUTH-01 (2)) | Chống dò mật khẩu và dò tài khoản |
| MFA | TOTP cho Committee, Supervisor, Admin (FR-AUTH-05, P2). **Khuyến nghị đưa các vai trò này vào MVP** vì đây là các tài khoản đặc quyền cao | Rủi ro RK-12 |
| Khôi phục mật khẩu | Liên kết dùng một lần, hạn ngắn; với vai trò đặc quyền cần quy trình có phê duyệt | Chống chiếm tài khoản |
| Giao tiếp máy với máy | Tally Worker và Chain Worker dùng mTLS và tài khoản dịch vụ riêng, không dùng phiên người dùng | Tách danh tính người và máy |
| Cast Gateway | **Không có phiên.** Xác thực bằng credential ẩn danh (Mục 11.3) | Không thể nối yêu cầu với người dùng |

### 10.2 Phân quyền (AuthZ)

Mô hình **RBAC có phạm vi theo cuộc bầu cử** cộng **chính sách phân tách nhiệm vụ** và **luồng phê duyệt**.

1. **Vai trò gắn với cuộc bầu cử.** Một người có thể là Voter ở cuộc này và Supervisor ở cuộc khác; quyền được kiểm tra theo cặp (người, cuộc bầu cử), không chỉ theo người.
2. **Mặc định từ chối.** Mỗi endpoint khai báo quyền cần có; thiếu khai báo thì bị chặn khi khởi động (kiểm tra trong CI).
3. **Chính sách tập trung** ở module `access`; controller không tự kiểm tra vai trò rải rác.
4. **Không có quyền xem nội dung phiếu** cho bất kỳ vai trò người dùng nào. Chỉ Tally Worker, trong bộ nhớ, khi đã đủ khóa.

### 10.3 Ma trận quyền

Ký hiệu: ✔ được phép; ✔* được phép trong phạm vi hạn chế (ghi chú); ✘ không được.

| Hành động | Voter | Committee | Supervisor | Admin | Ghi chú |
|---|---|---|---|---|---|
| Xem cuộc bầu cử của mình | ✔* | ✔ | ✔ | ✘ | Voter chỉ thấy cuộc có tên mình (FR-BAL-01) |
| Tạo, cấu hình cuộc bầu cử | ✘ | ✔ | ✘ | ✘ | Chỉ khi ở trạng thái Bản nháp |
| Nhập, điều chỉnh danh sách cử tri | ✘ | ✔ | ✘ | ✘ | Điều chỉnh sau khóa cần phê duyệt (FR-VTR-04) |
| Xem danh sách cử tri | ✘ | ✔* | ✔* | ✘ | Phạm vi cuộc của mình; mọi lần xem ghi nhật ký |
| Đề nghị khóa cấu hình | ✘ | ✔ | ✘ | ✘ | |
| Phê duyệt khóa cấu hình | ✘ | ✘ | ✔ | ✘ | Hai bên (BR-23) |
| Mở, đóng cuộc bầu cử | ✘ | ✔ | ✘ | ✘ | Đóng sớm cần phê duyệt |
| Xin credential, nộp phiếu | ✔ | ✘ | ✘ | ✘ | Cử tri trong danh sách đã chốt |
| Xem tham gia theo đơn vị | ✘ | ✔ | ✔ | ✘ | Không có số liệu theo ứng viên (BR-12) |
| Xem danh sách **chưa nhận credential** | ✘ | ✔* | ✔* | ✘ | Thay cho "chưa bỏ phiếu" (GĐ-16) vì hệ thống không biết ai đã nộp; ghi nhật ký |
| Đề nghị kiểm đếm | ✘ | ✔ | ✘ | ✘ | |
| Phê duyệt kiểm đếm | ✘ | ✘ | ✔ | ✘ | Hai bên (BR-17) |
| Nạp phần khóa | ✘ | ✔* | ✔* | ✘ | Chỉ người được chỉ định là người giữ khóa, qua cổng riêng |
| Xem kết quả sơ bộ | ✘ | ✔ | ✔ | ✘ | BR-12 |
| Đề nghị công bố | ✘ | ✔ | ✘ | ✘ | |
| Phê duyệt công bố | ✘ | ✘ | ✔ | ✘ | BR-23 |
| Xem kết quả đã công bố | ✔* | ✔ | ✔ | ✔* | Mức chi tiết theo cấu hình (FR-RES-02) |
| Xem nhật ký kiểm toán | ✘ | ✔* | ✔ | ✔* | Committee trong phạm vi; Admin chỉ nhật ký kỹ thuật |
| Yêu cầu kiểm tra toàn vẹn | ✘ | ✔ | ✔ | ✘ | FR-AUD-03 |
| Ghi nhận kiến nghị, sự cố | ✘ | ✔ | ✔ | ✘ | Chỉ thêm, không sửa |
| Quản lý tài khoản, gán vai trò | ✘ | ✘ | ✘ | ✔ | Không tự nâng quyền; gán vai trò đặc quyền cần căn cứ và hai người |
| Cấu hình hệ thống, sao lưu | ✘ | ✘ | ✘ | ✔ | Không ảnh hưởng cuộc bầu cử đã khóa |
| **Xem nội dung phiếu** | ✘ | ✘ | ✘ | ✘ | Không ai; chỉ Tally Worker trong bộ nhớ |
| Chạy dataset CVR Lab | ✘ | ✔ | ✘ | ✔ | Quyền `LAB_RUN` (GĐ-A04) |
| Xem kết quả CVR Lab | ✘ | ✔ | ✔ | ✔ | Quyền `LAB_VIEW` |

### 10.4 Quy tắc phân tách nhiệm vụ (kiểm tra bằng máy)

| Mã | Quy tắc | Nguồn |
|---|---|---|
| SoD-01 | Một tài khoản không giữ cả Committee và Supervisor trong cùng cuộc bầu cử | FR-AUTH-03 |
| SoD-02 | Ứng viên của cuộc bầu cử không giữ Committee hoặc Supervisor của cuộc đó [GĐ-14] | BR-07 |
| SoD-03 | Admin không giữ vai trò nghiệp vụ trong cuộc bầu cử | BR-20 |
| SoD-04 | Người đề nghị và người phê duyệt một bước trọng yếu phải khác người | BR-23 |
| SoD-05 | Admin không được tự gán hay tự mở rộng quyền của chính mình | FR-ADM-01 (4) |
| SoD-06 | Người giữ khóa không được là cùng một cá nhân với nhau; không một vai trò nào giữ đủ ngưỡng | NFR-SEC-06 |

### 10.5 Cấp quyền cho vai trò đặc quyền

- Admin gán Committee hoặc Supervisor cho một cuộc bầu cử phải ghi **căn cứ** (ví dụ số quyết định) (FR-ADM-01 (2)).
- Việc gán cần **hai người xác nhận**, hoặc xác nhận của đại diện có thẩm quyền [CẦN XÁC NHẬN] (BR-22).
- Mọi thay đổi vai trò vào nhật ký kiểm toán, và Supervisor được thông báo khi có thay đổi vai trò Committee ở cuộc mình giám sát.

### 10.6 Chống chiếm đoạt tài khoản cử tri (RK-13)

- Thông báo email cho cử tri khi credential được cấp (không có nội dung phiếu).
- Giới hạn tần suất, phát hiện đăng nhập bất thường (nhiều IP, nhiều thiết bị) và đưa vào cảnh báo cho Committee.
- Khuyến nghị bật MFA cho cử tri ở các cuộc bầu cử quan trọng (BCH Đoàn, BCH Hội) [CẦN XÁC NHẬN].
- Không có tính năng "đổi phiếu" trong MVP (BR-11), nên kẻ chiếm tài khoản chỉ có một cơ hội, và cử tri thật sẽ phát hiện qua email.

---

## 11. Bảo vệ bí mật phiếu bầu

Mục tiêu (BG-03, NFR-SEC-01, BR-13): không ai, kể cả quản trị hệ thống, người phát triển hay quản trị cơ sở dữ liệu, biết cử tri đã chọn ai, và không ai bỏ phiếu hai lần.

### 11.1 Mô hình đe dọa riêng cho bí mật phiếu

| Đối thủ | Khả năng giả định | Có biết cử tri chọn ai? | Chặn bởi |
|---|---|---|---|
| Người ngoài, cử tri khác | Nghe lén mạng | Không | TLS; phiếu mã hóa từ trình duyệt |
| Quản trị viên ứng dụng (vai trò `app_core`) | Biết ai đã nhận credential | Không | Phiếu nằm ở schema khác, mã hóa; credential không mang định danh |
| Quản trị cơ sở dữ liệu (đọc toàn bộ cụm) | Thấy `registry` và `ballotbox` | Không thể nối; không giải mã được | Chữ ký mù; mốc thời gian thô; phiếu chỉ là bản mã; không có khóa riêng trong hệ thống |
| Nhà phát triển hoặc kẻ chèn mã độc vào bản phát hành | Có thể thêm ghi log nội dung | **Có nguy cơ** | Mã hóa ở trình duyệt (phiếu rõ không đến máy chủ); SRI; xem xét mã; bản build có thể tái tạo; kiểm tra bản phát hành độc lập |
| Một hoặc vài người giữ khóa (dưới ngưỡng) | Giữ phần khóa | Không | Khóa chia ngưỡng |
| Đủ ngưỡng người giữ khóa thông đồng | Dựng lại khóa | Giải mã được **tập phiếu** nhưng phiếu không mang định danh, nên không biết **ai** chọn gì (trừ nhóm nhỏ, xem 11.7) | Phân tách vai trò người giữ khóa; ghi nhật ký nạp khóa |
| Kẻ xâm nhập Tally Worker | Thấy phiếu rõ lúc đếm | Thấy tập phiếu ẩn danh, **không có** registry | Cô lập, bộ nhớ, không quyền `registry` |
| Quan sát log proxy, tương quan thời gian và IP | Đối chiếu giờ cấp credential với giờ nộp | **Có nguy cơ** nếu không giảm tương quan | Mục 11.5 |
| Kẻ ép buộc hoặc mua phiếu | Đứng cạnh cử tri | Có | **Ngoài khả năng kiến trúc** (RK-06); xem 11.8 |
| Phần mềm độc hại trên máy cử tri | Đọc lựa chọn trước khi mã hóa | Có | Ngoài tầm hệ thống; khuyến cáo người dùng |

### 11.2 Phòng thủ nhiều lớp

```mermaid
flowchart LR
  subgraph ID["Phía danh tính - schema registry"]
    VR["Cử tri và bản ghi đã cấp credential"]
    SIGN["Dịch vụ ký mù credential"]
  end

  subgraph CL["Trình duyệt cử tri"]
    TOK["Token t và chữ ký s"]
    ENC["Phiếu đã mã hóa c"]
  end

  subgraph BX["Phía phiếu - schema ballotbox"]
    BOX["Phiếu mã hóa và băm token đã dùng"]
  end

  TW["Tally Worker - giải mã trong bộ nhớ"]
  KEYS["Phần khóa chia ngưỡng - ở người giữ khóa"]

  VR -->|"Đủ điều kiện, chưa cấp"| SIGN
  SIGN -->|"Chữ ký mù, máy chủ không thấy t"| TOK
  TOK -->|"t và s, không định danh"| BOX
  ENC --> BOX
  BOX --> TW
  KEYS --> TW
  BOX -.->|"Không có đường nối tới registry"| VR
```

| Lớp | Cơ chế | Chặn được | Còn lại |
|---|---|---|---|
| L1 | Mã hóa phiếu ngay trong trình duyệt bằng khóa công khai cuộc bầu cử | Máy chủ, DBA, kẻ ghi log đều không thấy nội dung | Mã độc phía client |
| L2 | Credential ẩn danh dùng chữ ký mù | Nối danh tính với phiếu qua dữ liệu máy chủ | Tương quan metadata |
| L3 | Tách schema và vai trò DB; không khóa ngoại giữa hai phía | Truy vấn nối bảng, lỗi lập trình | Người có quyền siêu cấp |
| L4 | Giảm tương quan metadata (Mục 11.5) | Tương quan thời gian, IP, thứ tự | Quan sát toàn mạng |
| L5 | Khóa giải mã chia ngưỡng, chỉ nạp khi kiểm đếm | Một người mở kho phiếu | Thông đồng đủ ngưỡng |
| L6 | Tally Worker cô lập, giải mã trong bộ nhớ, xáo trộn trước khi xuất | Rò rỉ thứ tự và phiếu rõ | Xâm nhập tại thời điểm đếm |
| L7 | Chính sách công bố nhóm nhỏ (Mục 11.7) | Lộ phiếu khi nhóm nhỏ chọn giống nhau | Cần tham số k đúng |
| L8 | Kiểm toán, công cụ xác minh độc lập | Che giấu hành vi vi phạm | Phát hiện, không ngăn |

### 11.3 Credential ẩn danh bằng chữ ký mù (ADR-03)

**Ý tưởng.** Cử tri chứng minh "tôi đủ điều kiện và chưa nhận" cho máy chủ, nhận về một chữ ký trên token mà máy chủ **không nhìn thấy**. Sau đó cử tri nộp phiếu kèm token và chữ ký qua kênh không định danh. Máy chủ xác minh chữ ký và chặn token dùng lại, nhưng không biết token thuộc cử tri nào.

Các bước:

1. Trình duyệt tạo token ngẫu nhiên `t`, làm mù thành `m`, gửi `m` kèm phiên đăng nhập.
2. Máy chủ kiểm tra tư cách và việc chưa cấp, đánh dấu **đã cấp** (ràng buộc duy nhất), ký mù `m`.
3. Trình duyệt gỡ mù ra chữ ký `s` hợp lệ cho `t`.
4. Trình duyệt nộp `(t, s, phiếu mã hóa)` tới Cast Gateway không phiên.
5. Gateway kiểm `s`, chèn băm của `t` vào bảng token đã dùng (ràng buộc duy nhất) cùng với phiếu trong **một giao dịch**.

Thuật toán đề xuất: chữ ký mù RSA theo chuẩn RFC 9474 [CẦN KIỂM TRA thư viện đã được kiểm định; **không tự cài đặt**].

| | Phương án A: tách dữ liệu, không chữ ký mù | **Phương án B (đề xuất): credential chữ ký mù** |
|---|---|---|
| Cách làm | Một giao dịch xóa liên kết giữa "đã bỏ phiếu" và phiếu; tin vào mã máy chủ | Bằng chứng toán học: máy chủ không có thông tin để nối |
| Giả định tin cậy | Máy chủ và DBA trung thực | Chỉ cần tin phép mật mã và mã trình duyệt |
| Độ phức tạp | Thấp | Trung bình đến cao |
| UX | Đơn giản (một bước) | Tự động hóa ở client, cử tri không cảm nhận khác biệt |
| Rủi ro riêng | Quản trị DB có thể nối nếu cấu hình sai | Credential bị mất; xử lý ở 8.4 |
| Khuyến nghị | Chỉ cho thí điểm cấp lớp nếu bị giới hạn nguồn lực | Cho BCH Đoàn, BCH Hội và mọi cuộc bầu cử có tranh chấp |

### 11.4 Mã hóa phiếu và quản lý khóa (ADR-04)

**Mã hóa phiếu.**

- Mỗi cuộc bầu cử có một **cặp khóa riêng**; khóa công khai nằm trong bản chụp cấu hình đã khóa; trình duyệt mã hóa bằng mã hóa lai (đóng gói khóa bằng khóa công khai, nội dung bằng mã hóa xác thực).
- **Kích thước phiếu cố định** (độn thêm dữ liệu) để độ dài không tiết lộ số lựa chọn.
- Máy chủ **không thấy nội dung phiếu nên không thể từ chối phiếu không hợp lệ lúc nộp**. Việc chặn chọn quá số (FR-BAL-03) thực hiện ở trình duyệt; nếu phiếu vẫn vi phạm, Tally Engine phân loại **OVERVOTE** khi đếm, đúng cách dataset CVR phân loại. Chứng minh không lộ (zero-knowledge) để máy chủ kiểm tra hợp lệ là hướng P3.

**Quản lý khóa riêng.**

| Giai đoạn | Việc làm | Người tham gia | Ghi chú |
|---|---|---|---|
| Sinh khóa | Nghi thức sinh khóa trên máy ngoại tuyến, có người chứng kiến; sinh cặp khóa và chia phần theo ngưỡng t trên n (GĐ-A05) | Người giữ khóa, đại diện Supervisor | Mã băm của kịch bản nghi thức được công bố trước |
| Phân phối | Mỗi phần mã hóa bằng cụm mật khẩu riêng của người giữ, lưu trên thiết bị riêng | Từng người giữ khóa | Hệ thống **không** lưu phần khóa |
| Công bố khóa công khai | Ghi vào cấu hình; băm vào nhật ký (và blockchain nếu bật) | Committee | |
| Trong thời gian bầu | Không ai có thể giải mã | | |
| Kiểm đếm | Người giữ khóa nạp phần qua cổng riêng vào Tally Worker; khóa dựng trong bộ nhớ | ≥ t người giữ khóa | MVP dùng cách dựng lại khóa trong bộ nhớ (Shamir) |
| Sau kiểm đếm | Xóa khóa khỏi bộ nhớ; hủy phần khóa theo quy trình khi cuộc bầu cử được lưu trữ | Người giữ khóa | |
| Mất phần khóa | Chọn n và t để chịu được mất một số phần (ví dụ 3 trên 5) | | **Mất quá nhiều phần nghĩa là không kiểm đếm được**; đây là rủi ro AR-05 |

Nâng cấp **P2**: giải mã ngưỡng bằng giải mã từng phần (các phần không bao giờ được ghép thành khóa đầy đủ) và sinh khóa phân tán không cần người chia khóa tin cậy.

### 11.5 Giảm tương quan metadata

| Rủi ro | Biện pháp |
|---|---|
| Giờ cấp credential khớp giờ nộp phiếu | Ghi mốc thời gian **làm tròn theo khoảng** (ví dụ 15 phút, tham số GĐ-A10) cho cả cấp credential và nhận phiếu; trình duyệt chờ **độ trễ ngẫu nhiên** trước khi nộp (có thể cấu hình, có hiển thị tiến độ cho cử tri) |
| Giờ chính xác ở nhật ký | Sự kiện nộp phiếu ghi theo **lô** và theo khoảng thời gian, không ghi từng phiếu |
| IP tại cổng nộp | Cast Gateway và proxy **không ghi IP, không ghi header định danh** trên đường `/cast`; dùng tên miền riêng |
| Thứ tự chèn phiếu | Mã phiếu ngẫu nhiên; **không dùng khóa tăng dần**; Tally Worker đọc theo thứ tự ngẫu nhiên; bản CVR công bố được xáo trộn |
| Kích thước phiếu | Kích thước cố định |
| Cookie chung giữa hai phía | Cast Gateway khác tên miền, không nhận cookie của API |

### 11.6 Cô lập kiểm đếm

Tally Worker: không nhận kết nối vào từ Internet; không có quyền đọc `registry`; tắt hoán đổi bộ nhớ ra đĩa và tệp lõi; chỉ xuất tổng hợp và bản CVR ẩn danh đã xáo trộn; bản dựng container có mã băm được ghi vào nhật ký (`TALLY_STARTED`) để người xác minh biết đúng mã nào đã chạy.

### 11.7 Công bố CVR ẩn danh và bảo vệ nhóm nhỏ (bài học từ dataset)

Nhóm nghiên cứu CVR 2020 chỉ ra: nếu trong một precinct chỉ có vài phiếu cùng kiểu phiếu và **tất cả chọn cùng ứng viên**, thì người biết ai có quyền bỏ phiếu ở đó suy ra được lựa chọn. Họ phát hiện 5.391 lựa chọn (0,003%) có nguy cơ này và xử lý bằng cách gộp nhóm.

Áp vào Học viện: một lớp 30 sinh viên, ban cán sự bầu gần như thống nhất, thì công bố phiếu theo lớp có thể lộ lựa chọn.

| Mức công bố | Nội dung | Điều kiện |
|---|---|---|
| M0 | Chỉ tổng kết quả toàn cuộc bầu | Luôn được |
| M1 | Tổng theo đơn vị (lớp, khoa) | Chỉ đơn vị có số phiếu ≥ k; đơn vị nhỏ được gộp hoặc ẩn |
| M2 | Từng phiếu ẩn danh (dạng CVR), không kèm đơn vị | Chỉ khi cuộc bầu đủ lớn và qua kiểm tra nhóm nhỏ |
| M3 | Từng phiếu ẩn danh kèm đơn vị | Chỉ khi mọi nhóm (đơn vị, kiểu phiếu) vượt k và không thuần nhất |

Ngưỡng `k` và mức được phép là **tham số do Học viện quyết định** [CẦN XÁC NHẬN]. Bộ phát hiện dùng chung mã với module `cvr-privacy` của CVR Lab (cùng thuật toán phát hiện và gộp nhóm), nên chạy thử trên dataset 2020 cũng là kiểm thử cho chức năng này.

### 11.8 Giới hạn còn lại (nói rõ, không giấu)

- **Ép buộc và mua phiếu khi bỏ phiếu từ xa** không thể loại trừ bằng kiến trúc (RK-06). Biện pháp bù: cân nhắc bỏ phiếu tại điểm cho cuộc quan trọng; cho phép đổi phiếu trước khi đóng nếu quy chế chấp thuận [CẦN XÁC NHẬN].
- **Mã độc trên thiết bị cử tri** nằm ngoài phạm vi bảo vệ.
- **Đủ ngưỡng người giữ khóa thông đồng** giải mã được tập phiếu ẩn danh; hệ thống chỉ bảo đảm họ không nối được phiếu với người.
- **Quan sát toàn bộ mạng** có thể thu hẹp tương quan dù đã giảm; mức giảm do tham số khoảng thời gian.
- **Phiếu không hợp lệ lọt qua trình duyệt bị sửa** được phát hiện lúc đếm chứ không lúc nộp.

### 11.9 Lộ trình nâng cấp

| Giai đoạn | Nâng cấp |
|---|---|
| MVP | Chữ ký mù, mã hóa phiếu, Shamir trong bộ nhớ Tally Worker, xáo trộn trước khi xuất |
| P2 | Giải mã ngưỡng từng phần; sinh khóa phân tán; biên nhận để cử tri tự kiểm tra phiếu có trong cây Merkle (FR-BAL-10) |
| P3 | Kiểm đếm bằng mã hóa đồng hình (cộng tổng không giải mã từng phiếu) kèm chứng minh hợp lệ; xáo trộn có thể kiểm chứng (mixnet); hướng kiểm chứng đầu cuối |

---

## 12. Kiểm toán

### 12.1 Các lớp bằng chứng

```mermaid
flowchart LR
  H1["H1 - Mã băm bản chụp cấu hình"] --> OPEN["Mở phiếu"]
  OPEN --> CAST["Nhận phiếu - điểm kiểm Merkle định kỳ"]
  CAST --> H2["H2 - Gốc Merkle và tổng phiếu khi đóng"]
  H2 --> TALLY["Kiểm đếm - nhận diện mã dựng của Tally Worker"]
  TALLY --> H3["H3 - Mã băm kết quả và bản CVR ẩn danh"]
  H3 --> PUB["Công bố"]
  PUB --> H4["H4 - Mã băm biên bản"]

  LOG[("Nhật ký chuỗi băm - schema audit")]
  H1 --> LOG
  H2 --> LOG
  H3 --> LOG
  H4 --> LOG
  LOG --> CP["Điểm kiểm ký bởi Committee và Supervisor"]
  CP --> EXT["Bản sao ngoại vi - đơn vị độc lập"]
  CP -.-> CHN["Neo blockchain riêng - tùy chọn"]
```

| Lớp | Bằng chứng | Chống lại | Ai kiểm tra |
|---|---|---|---|
| E1 | Nhật ký chuỗi băm (mỗi bản ghi băm cùng bản ghi trước) | Sửa, xóa, chèn sự kiện | Supervisor, công cụ xác minh |
| E2 | Cây Merkle của kho phiếu; điểm kiểm định kỳ; gốc khi đóng | Thêm, bớt, đổi phiếu sau khi nhận | Supervisor; cử tri với biên nhận (P2) |
| E3 | Bản chụp cấu hình có mã băm, khóa công khai nằm trong đó | Đổi quy tắc sau khi mở | Supervisor, công khai |
| E4 | Mã băm kết quả và bản CVR ẩn danh | Đổi kết quả sau khi đếm | Bất kỳ ai chạy lại Tally Engine |
| E5 | Điểm kiểm do hai bên cùng ký | Một bên dựng lại nhật ký | Công cụ xác minh |
| E6 | Bản sao điểm kiểm ra ngoài hệ thống (đơn vị độc lập, kho ghi một lần) | Admin dựng lại toàn bộ nhật ký | Đơn vị độc lập |
| E7 | Neo blockchain riêng (tùy chọn) | Tương tự E6, thêm dấu thời gian đa bên | Các nút tham gia |

### 12.2 Sự kiện kiểm toán

| Nhóm | Sự kiện tiêu biểu | Dữ liệu ghi | **Không** ghi |
|---|---|---|---|
| Xác thực | `LOGIN_SUCCESS`, `LOGIN_FAILED`, `SESSION_REVOKED`, `MFA_RESET` | Người dùng, thời điểm, kết quả | Mật khẩu |
| Quyền | `ROLE_ASSIGNED`, `ROLE_REVOKED`, `PERMISSION_DENIED` | Người thực hiện, đối tượng, căn cứ | |
| Cấu hình | `ELECTION_CREATED`, `CONFIG_CHANGED`, `ELECTION_LOCKED`, `ELECTION_OPENED`, `ELECTION_CLOSED` | Người, đối tượng, mã băm | |
| Danh sách | `ROLL_IMPORTED`, `ROLL_ADJUSTED`, `ROLL_VIEWED` | Người, số lượng, lý do | Nội dung danh sách |
| Phê duyệt | `APPROVAL_REQUESTED`, `APPROVAL_DECIDED` | Người đề nghị, người quyết, lý do | |
| Credential | `CREDENTIAL_ISSUED_BUCKET` | Số lượng theo khoảng thời gian | Token, định danh gắn với phiếu |
| Phiếu | `BALLOT_BATCH_ACCEPTED`, `MERKLE_CHECKPOINT` | Số phiếu theo lô, gốc Merkle | Nội dung, IP, thời gian chính xác từng phiếu |
| Kiểm đếm | `KEY_SHARE_SUBMITTED`, `TALLY_STARTED`, `TALLY_COMPLETED` | Người giữ khóa (không có phần khóa), mã băm kết quả, mã băm bản dựng | Phần khóa, phiếu rõ |
| Công bố | `RESULT_PUBLISHED`, `RESULT_CORRECTED` | Người, mã băm biên bản | |
| Kiến nghị | `OBJECTION_RECORDED` | Người, nội dung kiến nghị | |
| Hệ thống | `BACKUP_DONE`, `RESTORE_DRILL`, `INTEGRITY_CHECK`, `CHAIN_ANCHORED` | Kết quả, phạm vi | |

### 12.3 Chuỗi băm của nhật ký

- Mỗi sự kiện có số thứ tự, mã băm của bản ghi trước, và mã băm của chính nó tính trên nội dung chuẩn hóa (canonical) cùng mã băm trước.
- **Ép buộc ở cơ sở dữ liệu**: vai trò ghi chỉ có quyền INSERT; trigger từ chối UPDATE và DELETE (kể cả cho vai trò ghi); việc nối chuỗi tuần tự bằng khóa tư vấn (advisory lock) theo cuộc bầu cử.
- Sự kiện phiếu ghi **theo lô** để giảm tương quan thời gian (Mục 11.5) và giảm tranh chấp khóa.
- Định kỳ tạo **điểm kiểm** gồm mã băm đầu chuỗi hiện tại, được hai bên ký, xuất ra ngoài hệ thống (E6).
- Nhật ký kiểm toán tách biệt khỏi nhật ký ứng dụng; nhật ký ứng dụng không chứa dữ liệu nghiệp vụ nhạy cảm.

### 12.4 Cây Merkle kho phiếu và biên nhận

- Lá là mã băm của phiếu mã hóa. Điểm kiểm Merkle tạo theo khoảng thời gian và khi đóng phiếu (H2).
- Biên nhận gồm mã băm phiếu, mốc thời gian thô và chữ ký của hệ thống; **không** chứa nội dung. Ở P2, biên nhận kèm chứng minh có mặt trong cây để cử tri tự kiểm tra (FR-BAL-10).

### 12.5 Công cụ xác minh độc lập (`audit-verifier`)

Công cụ dòng lệnh chạy ngoại tuyến trên gói xuất (nhật ký, điểm kiểm, bản chụp cấu hình, bản CVR ẩn danh, gốc Merkle) và kiểm tra:

1. Chuỗi băm liền mạch, chữ ký điểm kiểm hợp lệ.
2. Gốc Merkle khớp tập phiếu mã hóa đã công bố.
3. Bản chụp cấu hình khớp mã băm đã ghi lúc khóa.
4. **Chạy lại Tally Engine** trên bản CVR ẩn danh cho đúng kết quả đã công bố.
5. Số liệu đối soát (Mục 12.6) tự nhất quán.

Đây chính là công cụ mà Supervisor và bên ngoài dùng; mã nguồn công khai để bất kỳ ai tự chạy.

### 12.6 Đối soát

| Mã | Kiểm tra | Hành động khi lệch |
|---|---|---|
| R1 | Số phiếu nhận ≤ số credential đã cấp | Chặn kiểm đếm, báo Supervisor |
| R2 | Số lá Merkle = số phiếu trong kho | Chặn, cảnh báo toàn vẹn |
| R3 | Tổng hợp lệ + trống + quá số + ghi tay = tổng phiếu giải mã | Chặn công bố |
| R4 | Chạy lại Tally Engine trên bản CVR ẩn danh cho cùng kết quả | Chặn công bố |
| R5 | Chênh lệch "đã cấp nhưng chưa nộp" được ghi nhận bởi Supervisor | Chưa đủ điều kiện kiểm đếm |

### 12.7 Quyền truy cập và lưu giữ nhật ký

Supervisor đọc toàn bộ nhật ký của cuộc bầu cử; Committee đọc trong phạm vi cuộc của mình; Admin chỉ đọc nhật ký kỹ thuật. Xuất gói xác minh cần Supervisor. Thời hạn lưu theo BR-25 [CẦN XÁC NHẬN].

### 12.8 Kiểm toán cho CVR Lab

Mỗi lần chạy sinh **báo cáo chạy** gồm: phiên bản mã, tham số, mã băm tệp đầu vào, phiên bản dataset, số liệu từng bước, kết luận đạt hoặc không đạt của từng quận. Báo cáo ghi kèm mã băm vào bảng `cvr` và không thể sửa (chỉ tạo bản mới), tương tự tinh thần nhật ký chẩn đoán theo quận của Nhóm nghiên cứu.

---

## 13. Module Blockchain tùy chọn (Hardhat + Solidity)

### 13.1 Mục tiêu và nguyên tắc

Module này **không bắt buộc**. Khi tắt, mọi chức năng vẫn chạy và kiểm toán vẫn đầy đủ (E1 đến E6). Khi bật, nó thêm một lớp bằng chứng **do nhiều đơn vị độc lập cùng giữ** (E7).

1. **Chỉ mạng riêng, có phân quyền (permissioned).** Cấm mạng công khai, kể cả mạng thử nghiệm công khai. Chain ID được kiểm tra theo danh sách cho phép trong cấu hình và trong CI.
2. **Chỉ ghi mã băm, số đếm, dấu thời gian.** Không ghi định danh, không ghi lựa chọn phiếu.
3. **Không phải nguồn sự thật.** Nguồn sự thật là PostgreSQL; chuỗi chỉ để đối chứng.
4. **Không chặn bầu cử.** Mạng lỗi thì sự kiện chờ trong outbox và thử lại.
5. **Giao diện hợp đồng chỉ nhận kiểu cố định** (băm 32 byte, số nguyên, mã trạng thái), **không nhận chuỗi văn bản tự do**, để không thể vô tình ghi dữ liệu cá nhân.

### 13.2 Được ghi và không được ghi

| Được ghi | Không được ghi |
|---|---|
| Mã định danh cuộc bầu cử dạng ngẫu nhiên (không phải tên) | Tên cuộc bầu cử có thể gợi danh tính, tên, mã sinh viên, email |
| Mã băm bản chụp cấu hình (H1), mã băm khóa công khai | **Băm của mã sinh viên hay email** (đoán ngược được bằng thử toàn bộ vì không gian nhỏ) |
| Gốc Merkle điểm kiểm, tổng phiếu, gốc khi đóng (H2) | Bản mã phiếu, token, chữ ký credential |
| Số credential đã cấp (tổng, không theo người) | Lựa chọn phiếu, kết quả theo đơn vị nhỏ |
| Mã băm kết quả và bản CVR ẩn danh (H3), mã băm biên bản (H4) | Địa chỉ IP, thời gian chính xác từng phiếu |
| Mã băm điểm kiểm nhật ký; mã băm bản dựng Tally Worker | Danh sách cử tri, danh sách người giữ khóa gắn tên |
| Mốc thời gian các chuyển trạng thái | Nội dung kiến nghị |

### 13.3 Hợp đồng thông minh (khái niệm, chưa có mã)

| Hợp đồng | Trách nhiệm | Sự kiện phát ra |
|---|---|---|
| `ElectionAnchor` | Đăng ký cuộc bầu cử (mã ngẫu nhiên), ghi H1, băm khóa công khai, mốc khóa, mở, đóng, công bố | `ElectionRegistered`, `StateAnchored` |
| `BallotBoxCheckpoint` | Ghi chuỗi điểm kiểm Merkle (chỉ thêm); điểm cuối (đóng) được đánh dấu | `CheckpointAdded`, `BoxSealed` |
| `ResultAnchor` | Ghi H3, H4, mã băm bản dựng Tally Worker, mã băm báo cáo CVR Lab (tùy chọn) | `ResultAnchored` |
| `AuditCheckpointAnchor` | Ghi mã băm đầu chuỗi nhật ký kiểm toán theo định kỳ | `AuditHeadAnchored` |
| `Attestation` | **Xác nhận chéo giữa hai đơn vị:** nút của Giám sát tự kiểm tra bản sao dữ liệu rồi ký xác nhận mã băm mà bên Ban tổ chức đã neo | `Attested` |

Tính chất bắt buộc: bản ghi **bất biến** (không có hàm xóa hoặc sửa); **không dùng hợp đồng nâng cấp được** trong thời gian cuộc bầu cử diễn ra; mỗi bản ghi có số phiên bản lược đồ; chỉ tài khoản dịch vụ được cấp phép mới ghi.

### 13.4 Mạng và công cụ

| Môi trường | Mạng | Vai trò của Hardhat |
|---|---|---|
| dev | Mạng Hardhat cục bộ | Biên dịch, kiểm thử, nút cục bộ, kịch bản triển khai |
| test | Mạng Hardhat trong CI | Kiểm thử hợp đồng và kiểm thử tích hợp với `chain-worker` |
| staging | Mạng riêng nhiều nút giống production | Hardhat chỉ dùng để triển khai |
| production | Mạng EVM riêng có phân quyền, do **tối thiểu ba đơn vị độc lập** vận hành nút (ví dụ Ban tổ chức, Giám sát, đơn vị an toàn thông tin) | Hardhat chỉ dùng để triển khai; **không phải mạng production** [CẦN XÁC NHẬN lựa chọn mạng] |

### 13.5 Hộp thư gửi (outbox) và chịu lỗi

- Sự kiện cần neo được ghi vào bảng outbox **trong cùng giao dịch** với thay đổi nghiệp vụ.
- `Chain Worker` lấy sự kiện, gửi giao dịch, lưu mã giao dịch; thử lại có lùi dần.
- Sự kiện được neo **không đồng bộ**, nên lỗi mạng không chặn chuyển trạng thái. Riêng bước **công bố** có thể cấu hình "chờ đã neo" nếu Học viện muốn chặt hơn [CẦN XÁC NHẬN].
- Mọi neo thành công ghi lại vào nhật ký (`CHAIN_ANCHORED`).

### 13.6 Giá trị thật và giới hạn

- Blockchain mang lại giá trị **chỉ khi có nhiều đơn vị độc lập cùng giữ nút**. Nếu chỉ một đơn vị vận hành tất cả nút, nó không hơn một nhật ký chuỗi băm có bản sao ngoại vi (E6).
- Nó **không** làm phiếu bí mật hơn, **không** ngăn xâm nhập, **không** thay thế kiểm toán; nó chỉ làm cho việc **viết lại lịch sử** trở nên khó và có người chứng kiến.
- Chi phí vận hành thêm (nút, khóa, nâng cấp) cần được cân nhắc so với lợi ích (GĐ-A09).

### 13.7 Kiểm thử và khóa

- Kiểm thử Hardhat: phát sự kiện đúng, từ chối ghi từ tài khoản lạ, không thể sửa hay xóa, từ chối đầu vào không đúng kiểu, xác nhận chéo hai đơn vị, tái diễn tình huống outbox trùng (idempotent).
- Khóa ký giao dịch của tài khoản dịch vụ lưu trong dịch vụ quản lý khóa hoặc tệp mã hóa [CẦN XÁC NHẬN]; **địa chỉ chuỗi không gắn với cử tri hay cá nhân cụ thể**, chỉ gắn với vai trò dịch vụ; có quy trình xoay khóa.

---

## 14. CVR Lab – thiết kế chi tiết

### 14.1 Mục tiêu

1. **Chạy được dataset CVR 2020** ở quy mô đầy đủ trên một máy chủ thông thường.
2. **Tái hiện đầy đủ các chức năng Nhóm nghiên cứu đã làm** (Mục 3.2, T1 đến T12).
3. **Kiểm chứng Tally Engine** dùng cho Học viện bằng bộ dữ liệu thực quy mô lớn, và chia sẻ mã với các chức năng của Election Mode (đếm, đối soát, công bố an toàn nhóm nhỏ).

### 14.2 Các module con, đầu vào, đầu ra và tiêu chí nghiệm thu

| Module | Vào | Ra | Tiêu chí nghiệm thu |
|---|---|---|---|
| `cvr-catalog` (T10, T12) | Thư mục Parquet đã tải | Danh mục bang, quận, phân vùng, số dòng, mã băm tệp, phiên bản | (1) Liệt kê đủ phân vùng `state=/county_name=`. (2) Ghi mã băm từng tệp. (3) Khớp danh sách quận trong `county_info.xlsx` nếu có; thiếu thì cảnh báo |
| `cvr-ingest` (T1) | Parquet (MVP). Tệp thô CSV, Excel, JSON, XML của máy Dominion, Hart, ES&S qua adapter (P2) | Dòng lựa chọn chuẩn trung gian | (1) Đọc luồng, giới hạn bộ nhớ. (2) Chạy lại được từ điểm dừng. (3) Với adapter thô: mỗi nhà sản xuất có bộ tệp mẫu và kiểm thử riêng |
| `cvr-normalize` (T2, T3, T4) | Dòng trung gian | Mô hình Ballot, Contest, Selection chuẩn; từ điển ứng viên và đảng | (1) Mọi dòng có loại lựa chọn: ứng viên, UNDERVOTE, OVERVOTE, WRITEIN. (2) Khóa phiếu (state, county, cvr_id) duy nhất. (3) Ứng viên được gom theo tên chuẩn hóa, báo cáo các tên nghi trùng để duyệt tay |
| `cvr-fragment` (T5) | Quận có phiếu phân mảnh, cấu hình cột nhóm và cột đích | Phiếu đã ghép, danh sách không ghép được | (1) Thuật toán xác định, không phụ thuộc thứ tự chạy. (2) Báo cáo số trang ghép và không ghép theo quận. (3) Phiếu không ghép được bị đánh dấu và **loại khỏi phân tích liên chức vụ** |
| `cvr-crosswalk` (T8) | Tên đơn vị của CVR, tên đơn vị của dữ liệu tham chiếu | Bảng đối chiếu có độ tin cậy | (1) Bước 1: khớp chính xác theo số phiếu các ứng viên chính. (2) Bước 2: chuẩn hóa tên rồi khớp theo khoảng cách chỉnh sửa. (3) Bước 3: khớp theo tổng độ lệch nhỏ nhất rồi **duyệt tay**. (4) Chỉ ghi liên kết đã chắc chắn |
| `cvr-validate` (T6, T7) | Tổng CVR, dữ liệu tham chiếu | Độ lệch theo ứng viên và quận, kết luận đạt hoặc không đạt, nguyên nhân | (1) Độ lệch quận = lớn nhất theo ứng viên của \|CVR − chính thức\| chia chính thức, tính trên ứng viên đảng lớn và Libertarian ở sáu chức vụ. (2) Ngưỡng đạt cấu hình, mặc định 1%. (3) Danh mục nguyên nhân: thiếu precinct, thiếu phương thức bỏ phiếu, bị che nhóm nhỏ, phiếu kiểm tay, khác. (4) Ghi chú theo quận |
| `cvr-privacy` (T9) | Dữ liệu có precinct và kiểu phiếu | Danh sách nhóm nguy cơ, đề xuất gộp nhóm | (1) Phát hiện nhóm (precinct, kiểu phiếu) mà mọi phiếu chọn cùng ứng viên ở ít nhất một chức vụ. (2) Gộp với nhóm nhỏ nhất cùng kiểu phiếu trong quận. (3) Sau gộp, số lựa chọn bị lộ bằng 0. (4) Ngưỡng nhóm cấu hình |
| `cvr-tabulate` (dùng `tally-core`) | Phiếu của phạm vi | Tổng theo ứng viên, theo đơn vị, tổng hợp đối soát | (1) Tổng bằng tổng dòng. (2) Chạy lại cho cùng kết quả. (3) Tổng theo quận cộng lại bằng tổng theo bang. (4) Hoán vị thứ tự phiếu không đổi kết quả |
| `cvr-analytics` (T11) | Dữ liệu đã chuẩn hóa | Bảng và biểu đồ (Mục 14.5) | Tái tạo được các bảng tham chiếu của bài báo trên cùng phạm vi |
| `cvr-report` (T12) | Kết quả các bước | Báo cáo chạy JSON và PDF | Ghi đủ phiên bản mã, tham số, mã băm đầu vào, phiên bản dataset |

### 14.3 Giao diện dòng lệnh dự kiến

CLI dùng cho chạy hàng loạt và tích hợp CI; giao diện web gọi cùng dịch vụ.

| Lệnh | Mô tả |
|---|---|
| `evote-lab catalog` | Quét kho Parquet, ghi danh mục |
| `evote-lab ingest --scope <bang hoặc quận>` | Nạp theo phạm vi |
| `evote-lab fragments --scope ...` | Ghép phiếu phân mảnh |
| `evote-lab crosswalk --scope ...` | Tạo và duyệt bảng đối chiếu tên đơn vị |
| `evote-lab validate --reference <nguồn> --threshold 0.01` | Đối soát |
| `evote-lab privacy --k <ngưỡng>` | Kiểm tra và gộp nhóm nhỏ |
| `evote-lab tabulate --scope ...` | Kiểm đếm bằng Tally Engine |
| `evote-lab analyze --name <phân tích>` | Chạy một phân tích |
| `evote-lab report --run <mã>` | Xuất báo cáo |
| `evote-lab verify --run <mã>` | Kiểm tra lại mã băm đầu vào và báo cáo |

### 14.4 Lưu trữ và hiệu năng (quy mô 166 triệu dòng)

| Tầng | Cách làm | Khi dùng |
|---|---|---|
| **Tầng 0 (mặc định)** | Truy vấn **trực tiếp Parquet** bằng DuckDB nhúng trong `cvr-worker`; kết quả tổng hợp ghi vào PostgreSQL schema `cvr` | Danh mục, đếm, đối soát, riêng tư, phân tích |
| **Tầng 1** | Nạp theo phạm vi (bang hoặc quận) vào bảng `cvr_ballot_choice` bằng `COPY`, khóa số nguyên (contest, candidate) thay cho chuỗi, phân vùng theo bang | Chạy lại Tally Engine từng phiếu, xem chi tiết một phiếu, kiểm thử E2E |
| **Tầng 2 (tùy chọn)** | Nạp toàn bộ dataset | Khi cần truy vấn quan hệ trên toàn dữ liệu |
| Phương án không dùng DuckDB | Đọc Parquet theo luồng bằng thư viện Node, nạp bằng `COPY`, tổng hợp bằng SQL | Nếu không muốn thêm công nghệ (chậm hơn, vẫn khả thi) |

- **Dung lượng ước tính thô (GĐ, cần đo):** bài báo ghi khoảng 700 MB dạng Parquet và khoảng 20 GB dạng văn bản. Nạp toàn bộ vào PostgreSQL với khóa số nguyên có thể ở mức vài chục GB kể cả chỉ mục.
- **Xử lý song song theo quận** với giới hạn đồng thời; mỗi quận là một đơn vị công việc có điểm dừng.
- **Không ảnh hưởng bầu cử thật:** `cvr-worker` có giới hạn CPU và bộ nhớ; chính sách tạm hoãn tác vụ nặng khi có cuộc bầu cử ở trạng thái **Đang mở** (cấu hình được).
- Prisma **không** dùng cho nạp khối lượng lớn (Mục 7.4).

### 14.5 Các phân tích hỗ trợ

| Mã | Phân tích | Chức năng đối ứng của Nhóm nghiên cứu |
|---|---|---|
| AN-01 | Đếm dòng theo chức vụ và theo bang | Ví dụ đếm theo `office` trong bài báo |
| AN-02 | Tổng phiếu theo ứng viên và đảng, theo chức vụ, quận, precinct | Kiểm đếm và đối soát |
| AN-03 | Tỷ lệ bỏ trống (UNDERVOTE) và quá số (OVERVOTE) theo chức vụ | Phân tích *roll-off* |
| AN-04 | Lọc cuộc tranh cử có cả hai đảng lớn; phát hiện cuộc không có đối thủ | Lọc *contested* trong ví dụ của bài báo |
| AN-05 | Phân loại phiếu theo các chức vụ không phải Tổng thống (toàn đảng này, toàn đảng kia, hỗn hợp) và bảng chéo với lựa chọn Tổng thống | Phân tích mức trung thành đảng |
| AN-06 | Tỷ lệ chia phiếu theo bang, quận, precinct | Phân tích *ticket splitting* |
| AN-07 | Phiếu cho đảng nhỏ và ghi tay | Phân tích phiếu đảng nhỏ |
| AN-08 | So sánh mức đại diện của mẫu CVR với toàn bang | Bảng so sánh phạm vi phủ dữ liệu |
| AN-09 | Thống kê tham gia, độ phủ theo chức vụ | Phạm vi phủ dữ liệu theo bang |

Lưu ý khi phân tích liên chức vụ: định danh cuộc tranh cử bằng (state, office, district); định danh phiếu bằng (state, county_name, cvr_id); loại các phiếu phân mảnh không có đủ chức vụ cần thiết.

### 14.6 Kiểm thử dựa trên dataset

**Mốc đối chiếu theo bài báo (bản arXiv v1) – phải kiểm tra lại theo phiên bản dataset thực tế** [CẦN KIỂM TRA]:

| Mốc | Giá trị theo bài báo |
|---|---|
| Tổng số dòng | 166.470.734 |
| Số dòng theo chức vụ | Tổng thống 42.710.448; Thượng viện Liên bang 19.667.514; Hạ viện Liên bang 42.613.049; Thượng viện Bang 22.146.498; Hạ viện Bang 38.770.601; Thống đốc 562.624 (tổng sáu chức vụ bằng tổng số dòng) |
| Kết quả đối soát | 258 quận không lệch ở cả sáu chức vụ; 104 quận có ứng viên lệch khác 0 nhưng không quá 1% |
| Khớp precinct | 23.139 precinct trong 312 quận được khớp; 20.139 khớp chính xác; 21.773 khớp trong sai số 3 phiếu |
| Phiếu có nguy cơ lộ | 5.391 lựa chọn (0,003%) nếu không gộp precinct |
| Bảng chéo năm bang chiến trường (Wisconsin, Michigan, Georgia, Arizona, Nevada) | Tổng 8.686.512 phiếu có Tổng thống; nhóm toàn Dân chủ ở các chức vụ còn lại 3.505.313; toàn Cộng hòa 3.658.541; hỗn hợp 1.522.658 |

**Thuộc tính cần kiểm thử (property tests):** xác định (chạy lại cho cùng kết quả); bất biến theo hoán vị thứ tự phiếu; tính cộng (tổng quận bằng tổng bang); nhất quán loại lựa chọn; mã băm đầu vào không đổi thì báo cáo không đổi.

### 14.7 Bộ sinh dữ liệu giả lập cho Học viện

Vì CVR 2020 không có cử tri và danh tính (Mục 3.3), cần bộ sinh giả lập **chỉ chạy ở môi trường không phải production**, có hạt giống ngẫu nhiên cố định để tái lập:

- Tạo cuộc bầu cử có đơn vị (khoa, lớp), danh sách cử tri, kiểu phiếu, nhiều chức danh, số ghế khác nhau.
- Mô hình hành vi: tỷ lệ tham gia, tỷ lệ bỏ trống, chọn quá số, lớp nhỏ chọn đồng loạt (để thử bảo vệ nhóm nhỏ), nộp trùng đồng thời, mất mạng.
- Dùng cho: kiểm thử luồng credential, chống phiếu trùng, kiểm thử tải 500 phiên đồng thời, kiểm thử công bố M0 đến M3, diễn tập phê duyệt hai bên.

### 14.8 Ranh giới và cách diễn giải

- Kết quả CVR Lab là **kiểm chứng kỹ thuật và phân tích**, không phải kiểm toán bầu cử Hoa Kỳ. Bài báo nhấn mạnh mục tiêu của họ không phải là kiểm toán, và CVR không phải kết quả chính thức.
- **Độ lệch không đồng nghĩa với gian lận**; giao diện hiển thị nguyên nhân đã biết (thiếu phương thức bỏ phiếu, phiếu kiểm tay, che dữ liệu) và dùng ngôn ngữ trung lập.
- Tuân thủ giấy phép và yêu cầu trích dẫn của dataset [CẦN KIỂM TRA]. Trích dẫn: Kuriwaki và cộng sự, 2024.
- CVR Lab không nhập dữ liệu vào schema của bầu cử thật.

### 14.9 Bản đồ: chức năng Nhóm nghiên cứu sang chức năng Học viện

| Chức năng của Nhóm nghiên cứu | Chức năng tương ứng ở Học viện | Mã |
|---|---|---|
| Chuẩn hóa dữ liệu nhiều định dạng | Nhập và kiểm tra danh sách cử tri, ứng viên | FR-VTR-01, 02, FR-CND-01 |
| Ghép phiếu phân mảnh | Không cần (phiếu điện tử là một bản ghi) | Không áp dụng |
| Phân loại undervote, overvote, write-in | Phiếu trắng, quá số, ghi tay theo quy tắc | BR-14, FR-CNT-05 |
| Đối soát với kết quả chính thức | Đối soát R1 đến R5 và `audit-verifier` | Mục 12.6 |
| Bảo vệ riêng tư bằng gộp nhóm | Mức công bố M0 đến M3 | Mục 11.7 |
| Lưu Parquet và truy vấn cột | Xuất CVR ẩn danh; lưu trữ cuộc bầu cử | FR-ADM-05, FR-RES-03 |
| Phân tích hành vi bỏ phiếu | Báo cáo thống kê và phân tích tham gia | FR-RES-04 |
| Báo cáo từng quận và mã chạy | Biên bản kiểm đếm và gói xác minh | FR-RES-03, Mục 12.5 |

---

## 15. Danh sách API dự kiến

Quy ước: tiền tố `/api/v1` (trừ Cast Gateway và cổng khóa). Quyền: **V** Voter, **C** Committee, **S** Supervisor, **A** Admin, **L** quyền Lab (`LAB_RUN` hoặc `LAB_VIEW`), **K** người giữ khóa, **P** công khai, **M** dịch vụ nội bộ. Dấu `*` nghĩa là có điều kiện (ghi ở cột mô tả). Mọi endpoint ghi đều kiểm tra phạm vi cuộc bầu cử.

### 15.1 Xác thực

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | `/auth/login` | P | Đăng nhập (FR-AUTH-01) |
| POST | `/auth/logout` | Đã đăng nhập | Kết thúc phiên |
| POST | `/auth/mfa/verify` | Đã đăng nhập | Xác thực yếu tố thứ hai (FR-AUTH-05) |
| GET | `/auth/me` | Đã đăng nhập | Thông tin người dùng và vai trò theo cuộc bầu cử |
| POST | `/auth/password/forgot` | P | Yêu cầu khôi phục |
| POST | `/auth/password/reset` | P | Đặt lại bằng mã dùng một lần |
| POST | `/auth/password/change` | Đã đăng nhập | Đổi mật khẩu |

### 15.2 Người dùng và vai trò

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET, POST | `/users` | A | Danh sách, tạo tài khoản (FR-ADM-01) |
| GET, PATCH | `/users/:id` | A | Xem, cập nhật |
| POST | `/users/:id/lock`, `/users/:id/unlock` | A | Khóa, mở khóa |
| GET | `/elections/:id/roles` | C, S, A | Phân công vai trò trong cuộc bầu cử |
| POST | `/elections/:id/roles` | A* | Gán vai trò, bắt buộc có căn cứ, cần phê duyệt (SoD-05) |
| DELETE | `/elections/:id/roles/:rid` | A* | Thu hồi, cần phê duyệt với vai trò đặc quyền |

### 15.3 Cuộc bầu cử, cuộc bầu (contest), ứng viên

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections` | V, C, S | Danh sách cuộc bầu cử theo vai trò của tôi |
| POST | `/elections` | C | Tạo (FR-ELE-01) |
| GET | `/elections/:id` | V*, C, S | Chi tiết; Voter chỉ thấy phần công khai |
| PUT | `/elections/:id/config` | C | Cập nhật tham số, khóa lạc quan theo `version`, chỉ khi Bản nháp (FR-ELE-02) |
| GET | `/elections/:id/config-preview` | C, S | Bản xem trước tổng hợp |
| GET | `/elections/:id/state-history` | C, S | Lịch sử chuyển trạng thái |
| POST | `/elections/:id/open`, `/close` | C | Mở, đóng thủ công (FR-ELE-03) |
| POST | `/elections/:id/extend` | C* | Đề nghị gia hạn, cần phê duyệt (FR-ELE-05) |
| POST | `/elections/:id/cancel` | C* | Đề nghị hủy, cần phê duyệt |
| POST | `/elections/:id/clone` | C | Nhân bản từ mẫu (P2, FR-ELE-06) |
| GET, POST | `/elections/:id/contests` | C, S | Danh sách, thêm cuộc bầu |
| PUT | `/elections/:id/contests/:cid` | C | Sửa khi Bản nháp |
| GET, POST | `/elections/:id/contests/:cid/candidates` | C, S | Danh sách, thêm ứng viên (FR-CND-01) |
| PUT, DELETE | `/elections/:id/contests/:cid/candidates/:kid` | C | Sửa, xóa khi Bản nháp |

### 15.4 Danh sách cử tri

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | `/elections/:id/voters/imports` | C | Tải tệp, tạo báo cáo xem trước (FR-VTR-01, 02) |
| GET | `/elections/:id/voters/imports/:jid` | C | Báo cáo lỗi theo dòng |
| POST | `/elections/:id/voters/imports/:jid/confirm` | C | Xác nhận nhập |
| GET | `/elections/:id/voters` | C, S | Danh sách phân trang, che bớt thông tin, mỗi lần xem ghi nhật ký |
| GET | `/elections/:id/voters/summary` | C, S | Tổng số, theo đơn vị (FR-VTR-03) |
| POST | `/elections/:id/voters/adjustments` | C | Đề xuất điều chỉnh sau khi chốt, cần phê duyệt (FR-VTR-04) |
| GET | `/me/eligibility?electionId=` | V | Tôi có trong danh sách không (FR-BAL-01) |

### 15.5 Phê duyệt

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/approvals` | C, S | Danh sách yêu cầu phê duyệt |
| POST | `/elections/:id/approvals` | C | Tạo đề nghị; `type` thuộc LOCK_CONFIG, TALLY_START, PUBLISH, EXTEND, CANCEL, RECOUNT, ROLL_ADJUST, ROLE_ASSIGN |
| GET | `/elections/:id/approvals/:aid` | C, S | Chi tiết |
| POST | `/elections/:id/approvals/:aid/decision` | S* | Phê duyệt hoặc từ chối kèm lý do; người đề nghị khác người quyết (SoD-04) |

### 15.6 Khóa của cuộc bầu cử

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | `/elections/:id/keys/public` | C | Đăng ký khóa công khai và mã băm báo cáo nghi thức; cần phê duyệt hai bên |
| GET | `/elections/:id/keys/public` | P | Lấy khóa công khai |
| GET, POST | `/elections/:id/key-holders` | C, S | Chỉ định người giữ khóa (ngưỡng t trên n), không chứa phần khóa |
| POST | `/tally-worker/v1/shares` | K | Nạp phần khóa **vào Tally Worker** qua mTLS và cổng riêng, **không đi qua API chính** |

### 15.7 Credential và bỏ phiếu

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/ballot-definition` | V | Cấu trúc phiếu, thứ tự ứng viên cố định; **việc xáo thứ tự cho từng cử tri làm ở trình duyệt** để máy chủ không biết thứ tự người đó thấy |
| GET | `/elections/:id/credential-params` | V | Khóa kiểm chữ ký credential, tham số khoảng thời gian |
| POST | `/elections/:id/credentials` | V | Gửi giá trị đã làm mù, nhận chữ ký mù; cấp **tối đa một lần** (FR-BAL-05) |
| GET | `/elections/:id/credentials/status` | V | Đã được cấp credential hay chưa (hỗ trợ FR-BAL-07) |
| GET | `/cast/v1/elections/:id/params` | P | Khóa công khai, mã băm cấu hình, cấu trúc phiếu (cổng không phiên) |
| POST | `/cast/v1/ballots` | Credential | Nộp `(t, s, phiếu mã hóa)`; idempotent theo băm phiếu; trả biên nhận (FR-BAL-04, 06) |
| GET | `/cast/v1/receipts/:hash` | P | Xác nhận biên nhận có trong kho phiếu |
| GET | `/cast/v1/merkle/proofs/:hash` | P | Chứng minh có mặt trong cây Merkle (P2, FR-BAL-10) |

### 15.8 Theo dõi trong thời gian mở phiếu

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/turnout` | C, S | Số credential đã cấp, số phiếu nhận, tỷ lệ theo đơn vị; **không có số liệu theo ứng viên** (FR-BAL-08) |
| GET | `/elections/:id/turnout/stream` | C, S | Luồng sự kiện cập nhật (SSE) |
| GET | `/elections/:id/credentials/pending` | C*, S* | Danh sách chưa nhận credential để nhắc, ghi nhật ký mỗi lần xem (GĐ-16) |
| POST | `/elections/:id/reminders` | C | Gửi nhắc cho người chưa nhận credential |

### 15.9 Đóng phiếu, kiểm đếm

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/reconciliation` | C, S | Báo cáo đối soát R1 đến R5 (FR-CNT-02) |
| POST | `/elections/:id/reconciliation/acknowledgements` | S | Ghi nhận xử lý chênh lệch "đã cấp chưa nộp" |
| POST | `/elections/:id/tally-requests` | C | Đề nghị kiểm đếm, tạo phê duyệt TALLY_START (FR-CNT-03) |
| GET | `/elections/:id/tally-runs` | C, S | Danh sách lần chạy |
| GET | `/elections/:id/tally-runs/:rid` | C, S | Trạng thái, mã băm kết quả, mã băm bản dựng |
| POST | `/elections/:id/recount-requests` | C* | Đề nghị kiểm đếm lại, cần phê duyệt (P2, FR-CNT-07) |

### 15.10 Kết quả và báo cáo

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/results/preliminary` | C, S | Kết quả sơ bộ kèm đối soát (FR-RES-01) |
| POST | `/elections/:id/results/publish-requests` | C | Đề nghị công bố, tạo phê duyệt PUBLISH (FR-RES-02) |
| GET | `/elections/:id/results` | V, C, S, A | Kết quả đã công bố theo mức chi tiết cấu hình |
| GET | `/elections/:id/results/minutes` | V*, C, S | Biên bản PDF (FR-RES-03) |
| GET | `/elections/:id/results/anonymized-cvr` | P* | Bản CVR ẩn danh theo mức M0 đến M3 (Mục 11.7) |
| GET | `/elections/:id/reports/turnout` | C, S | Báo cáo thống kê (FR-RES-04), xuất CSV hoặc PDF |
| POST | `/elections/:id/results/corrections` | C* | Đính chính sau công bố, cần phê duyệt (BR-18) |

### 15.11 Kiểm toán và giám sát

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/elections/:id/audit-events` | S, C*, A* | Tra cứu, lọc theo thời gian, người, loại; phạm vi theo vai trò (FR-AUD-02) |
| GET | `/elections/:id/audit/checkpoints` | S, C | Danh sách điểm kiểm |
| POST | `/elections/:id/audit/checkpoints/:cid/sign` | C, S | Ký điểm kiểm (mỗi bên một chữ ký) |
| GET | `/elections/:id/audit/export` | S | Gói xác minh cho `audit-verifier` (Mục 12.5) |
| POST | `/elections/:id/integrity-checks` | C, S | Yêu cầu kiểm tra toàn vẹn (FR-AUD-03) |
| GET | `/elections/:id/integrity-checks/:iid` | C, S | Kết quả khớp hoặc không khớp |
| GET, POST | `/elections/:id/objections` | C, S | Danh sách, ghi nhận kiến nghị, chỉ thêm (FR-AUD-04) |

### 15.12 Quản trị hệ thống

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/admin/system/health` | A | Tình trạng (FR-ADM-04) |
| GET | `/admin/system/metrics` | A | Số phiên, độ trễ, lỗi; không có dữ liệu phiếu |
| GET, PUT | `/admin/config` | A | Cấu hình hệ thống, không ảnh hưởng cuộc bầu cử đã khóa (FR-ADM-02) |
| GET, POST | `/admin/backups` | A | Danh sách, tạo sao lưu (FR-ADM-03) |
| POST | `/admin/restore-drills` | A | Diễn tập khôi phục |
| GET | `/admin/jobs` | A | Hàng đợi công việc |
| POST | `/elections/:id/archive` | C, S, A* | Lưu trữ chỉ đọc; cần phê duyệt (FR-ADM-05) |

### 15.13 Blockchain (khi bật)

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/chain/status` | A, S | Tình trạng kết nối mạng riêng |
| GET | `/elections/:id/chain/anchors` | C, S | Danh sách bản ghi neo, mã giao dịch |
| POST | `/elections/:id/chain/attest` | S | Nút của Giám sát xác nhận chéo sau khi tự kiểm tra |

### 15.14 Công khai và xác minh

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/public/elections/:id/bundle` | P* | Gói công khai (cấu hình đã khóa, khóa công khai, gốc Merkle, kết quả, mã băm) khi đã công bố |
| GET | `/public/health` | P | Kiểm tra sống |

### 15.15 CVR Lab

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/lab/datasets` | L | Danh mục dataset đã đăng ký (T10, T12) |
| POST | `/lab/datasets` | L(run) | Đăng ký thư mục dataset, tính mã băm |
| GET | `/lab/datasets/:id/partitions` | L | Bang, quận, số dòng |
| POST | `/lab/reference-results/imports` | L(run) | Nạp dữ liệu tham chiếu kết quả chính thức (GĐ-A07) |
| GET | `/lab/reference-results` | L | Danh sách bộ tham chiếu |
| POST | `/lab/runs` | L(run) | Tạo lần chạy: phạm vi, ngưỡng, tầng lưu trữ; trả `202` |
| GET | `/lab/runs` | L | Danh sách lần chạy |
| GET | `/lab/runs/:id` | L | Trạng thái, tham số, mã băm đầu vào |
| DELETE | `/lab/runs/:id` | L(run) | Hủy lần chạy đang diễn ra |
| GET | `/lab/runs/:id/progress` | L | Tiến độ (SSE) |
| GET | `/lab/runs/:id/counties` | L | Trạng thái từng quận, số phiếu ghép và không ghép (T5) |
| POST | `/lab/crosswalk/suggestions` | L(run) | Sinh gợi ý đối chiếu tên đơn vị (T8) |
| PUT | `/lab/crosswalk/:id` | L(run) | Duyệt tay một đối chiếu |
| GET | `/lab/runs/:id/validation` | L | Độ lệch theo quận và ứng viên, lọc đạt hoặc không đạt (T6) |
| GET | `/lab/runs/:id/validation/:state/:county` | L | Chi tiết một quận, nguyên nhân, ghi chú (T7) |
| GET | `/lab/runs/:id/privacy` | L | Nhóm nguy cơ lộ phiếu (T9) |
| POST | `/lab/runs/:id/privacy/pooling-preview` | L(run) | Xem trước kết quả gộp nhóm theo ngưỡng k |
| GET | `/lab/runs/:id/tallies` | L | Tổng theo ứng viên, quận, bang |
| POST | `/lab/runs/:id/tabulate` | L(run) | Chạy lại Tally Engine từng phiếu trên phạm vi đã nạp (Tầng 1) |
| GET | `/lab/runs/:id/analytics/:name` | L | `name` thuộc AN-01 đến AN-09 (T11) |
| GET | `/lab/runs/:id/report` | L | Báo cáo chạy JSON hoặc PDF (T12) |
| GET | `/lab/runs/:id/export` | L | Xuất CSV các bảng kết quả |
| POST | `/lab/synthetic-elections` | L(run) | Tạo dữ liệu giả lập Học viện (Mục 14.7); **bị tắt ở production** |

### 15.16 Loại công việc nền (nội bộ, không công khai)

`TALLY_START`, `CVR_CATALOG`, `CVR_INGEST`, `CVR_FRAGMENT`, `CVR_CROSSWALK`, `CVR_VALIDATE`, `CVR_PRIVACY`, `CVR_TABULATE`, `CVR_ANALYZE`, `CVR_REPORT`, `CHAIN_ANCHOR`, `AUDIT_CHECKPOINT`, `INTEGRITY_CHECK`, `ROLL_IMPORT`, `NOTIFY`, `BACKUP`.

---

## 16. Phân tích rủi ro bảo mật

### 16.1 Mô hình đe dọa theo thành phần (STRIDE rút gọn)

| Thành phần | Mối đe dọa chính | Biện pháp |
|---|---|---|
| Trình duyệt và SPA | Giả mạo giao diện, chèn mã (XSS), mã độc ở thư viện mật mã, clickjacking | CSP chặt, SRI, không script ngoài, phiên bản mã đóng băng khi bầu cử, chống khung nhúng |
| API Server | Chiếm phiên, vượt quyền (leo thang, truy cập ngang cấp), CSRF, chèn SQL, từ chối dịch vụ | Phiên phía máy chủ, kiểm tra quyền theo phạm vi cuộc bầu cử, SameSite và mã CSRF, truy vấn tham số hóa, giới hạn tần suất |
| Cast Gateway | Tấn công từ chối dịch vụ, phiếu rác, tương quan metadata | Kiểm chữ ký rẻ ở cửa vào, mỗi credential một phiếu, không ghi IP, giới hạn kết nối |
| Dịch vụ credential | Cấp hai lần, cấp cho người không đủ điều kiện, lộ khóa ký | Ràng buộc duy nhất và giao dịch, kiểm tra tư cách ở máy chủ, khóa ký ngoài mã nguồn, ghi nhật ký |
| Kho phiếu (`ballotbox`) | Sửa, xóa, chèn phiếu; đọc bản mã | Vai trò chỉ thêm, trigger chặn sửa xóa, cây Merkle, điểm kiểm |
| Tally Worker | Xâm nhập, thay bản dựng, rò phiếu rõ | Mạng cô lập, không đọc `registry`, mã băm bản dựng trong nhật ký, bộ nhớ không hoán đổi, xóa khóa sau đếm |
| Nhật ký kiểm toán | Sửa, xóa, dựng lại chuỗi | Chuỗi băm, trigger, điểm kiểm hai bên ký, bản sao ngoại vi, neo (tùy chọn) |
| Blockchain riêng | Ghi dữ liệu nhạy cảm, nút bị chiếm, lệch bản | Hợp đồng chỉ nhận kiểu cố định, danh sách chain ID, nhiều đơn vị giữ nút, outbox |
| CVR Lab | Tệp đầu vào giả, chiếm tài nguyên, diễn giải sai | Mã băm đầu vào, giới hạn tài nguyên, nhãn trung lập, tách schema |
| CI/CD, chuỗi cung ứng | Phụ thuộc độc hại, bản phát hành bị can thiệp | Khóa phiên bản thư viện, quét lỗ hổng, danh mục thành phần (SBOM), bản dựng có ký và tái tạo được |
| Hạ tầng | Lộ bí mật, sao lưu không mã hóa, lệch đồng hồ | Quản lý bí mật tập trung, sao lưu mã hóa, đồng bộ giờ chuẩn |

### 16.2 Rủi ro kiến trúc

Mức độ là đánh giá sơ bộ, cần rà soát cùng đơn vị an toàn thông tin của Học viện.

| Mã | Rủi ro | Mức | Biện pháp | Kiểm chứng | Liên kết PRD |
|---|---|---|---|---|---|
| AR-01 | Lộ bí mật phiếu qua tương quan thời gian, IP, thứ tự chèn | Cao | Mục 11.5: mốc thô, độ trễ ngẫu nhiên, không ghi IP, mã phiếu ngẫu nhiên | Diễn tập đỏ: cố nối phiếu với cử tri từ bản sao cơ sở dữ liệu và nhật ký proxy | RK-11 |
| AR-02 | Mã độc chèn vào frontend hoặc thư viện mật mã | Cao | SRI, khóa phiên bản, xem xét mã mật mã, bản dựng tái tạo được, kiểm tra bản phát hành độc lập | Đối chiếu mã băm bản phát hành; kiểm thử xâm nhập | RK-12, RK-16 |
| AR-03 | Lỗi mật mã do tự cài đặt hoặc dùng sai thư viện | Cao | Chỉ dùng thư viện đã kiểm định; không tự cài thuật toán; kiểm tra bằng vectơ kiểm thử chuẩn | Xem xét mật mã độc lập | NFR-SEC-01 |
| AR-04 | Mất credential hoặc cấp cho tài khoản bị chiếm | Cao | Tự động hóa cấp và nộp ở trình duyệt, lưu IndexedDB, thông báo email, quy trình cấp lại có phê duyệt | Kiểm thử mất mạng, đóng trình duyệt, đổi thiết bị | RK-13, RK-14 |
| AR-05 | Mất phần khóa, không đủ ngưỡng nên **không kiểm đếm được** | Cao (tác động rất cao) | Chọn n, t chịu mất một số phần; phần dự phòng; diễn tập nạp khóa trước ngày bầu | Diễn tập kiểm đếm với dữ liệu giả lập ở staging | RK-07 |
| AR-06 | Thông đồng đủ ngưỡng người giữ khóa | Trung bình | Người giữ khóa thuộc nhiều đơn vị; ghi nhật ký nạp khóa; P2 giải mã từng phần | Rà soát phân bổ người giữ khóa | RK-12 |
| AR-07 | Tally Worker bị xâm nhập hoặc bản dựng bị thay | Cao | Mạng cô lập, mã băm bản dựng trong nhật ký, nhiều bên kiểm tra bản dựng | `audit-verifier` chạy lại kết quả độc lập | RK-12 |
| AR-08 | Quản trị viên dựng lại toàn bộ nhật ký | Cao | Điểm kiểm hai bên ký, bản sao ngoại vi, neo (tùy chọn) | So điểm kiểm ngoại vi với nhật ký | RK-19 |
| AR-09 | Tranh chấp giao dịch khi 500 phiên cấp credential đồng thời | Trung bình | Ràng buộc duy nhất làm chốt chặn cuối; thử lại có lùi dần; kiểm thử tải | Kiểm thử đồng thời và tải | RK-14, NFR-PERF |
| AR-10 | Từ chối dịch vụ gần giờ đóng phiếu | Cao | Giới hạn tần suất, hạ tầng dư, gia hạn có phê duyệt | Kiểm thử tải và chịu lỗi | RK-15 |
| AR-11 | Phiếu rác hoặc phiếu quá số do client bị sửa | Thấp | Mỗi credential một phiếu; phân loại OVERVOTE khi đếm; kích thước cố định | Kiểm thử với client giả mạo | FR-BAL-03 |
| AR-12 | Rò rỉ danh sách cử tri | Cao | Thu thập tối thiểu, mã hóa cột, che bớt khi hiển thị, ghi nhật ký mỗi lần xem | Rà soát quyền, kiểm thử xuất dữ liệu | RK-18 |
| AR-13 | Cấu hình sai tham số quy chế | Cao | Kiểm tra hợp lệ, trường căn cứ quy chế, **chạy thử cấu hình bằng bộ giả lập trước khi khóa**, Supervisor đối chiếu | Kịch bản thử cấu hình | RK-01 |
| AR-14 | Thiết kế lệch với PRD ở FR-CNT-02, FR-BAL-03, FR-BAL-08 (GĐ-16) | Trung bình | Cập nhật PRD theo Mục 8.4, 11.4, 10.3 trước khi nghiệm thu | Rà soát chéo PRD và kiến trúc | Nhiều mục |
| AR-15 | Giới hạn của ORM (nạp khối lượng lớn, trigger, phân vùng) | Trung bình | SQL thuần có xem xét; COPY hoặc DuckDB cho nạp lớn | Kiểm thử hiệu năng nạp | NFR-PERF |
| AR-16 | CVR Lab chiếm tài nguyên ảnh hưởng bầu cử thật | Trung bình | Giới hạn tài nguyên, tạm hoãn khi có cuộc **Đang mở**, ưu tiên tách máy | Kiểm thử tải kết hợp | NFR-REL |
| AR-17 | Diễn giải sai kết quả Lab (độ lệch coi là gian lận) | Trung bình | Nhãn trung lập, nêu nguyên nhân đã biết, ghi giới hạn ở báo cáo | Rà soát văn bản giao diện | Mục 14.8 |
| AR-18 | Module blockchain làm tăng bề mặt tấn công hoặc ghi nhầm dữ liệu nhạy cảm | Trung bình | ABI kiểu cố định, danh sách chain ID, quét CI, tắt được | Kiểm thử Hardhat; rà soát ABI | Mục 13 |
| AR-19 | Phiên bản hoặc giấy phép dataset thay đổi | Thấp | Ghi phiên bản và mã băm; kiểm tra giấy phép lúc đăng ký | Kiểm tra khi nạp | Mục 3.6 |
| AR-20 | Ép buộc, mua phiếu khi bỏ phiếu từ xa | Cao (tồn dư) | Không loại trừ được bằng kiến trúc; tùy chọn bỏ phiếu tại điểm, đổi phiếu nếu quy chế cho phép | Quyết định chính sách | RK-06 |

### 16.3 Chuỗi cung ứng và vận hành

- Khóa phiên bản mọi phụ thuộc, quét lỗ hổng định kỳ, theo dõi cảnh báo; **chỉ nâng cấp thư viện trong thời gian không có cuộc bầu cử đang mở**.
- Bản dựng container có ký và có mã băm; Tally Worker và frontend là hai thành phần cần **bản dựng tái tạo được**.
- Bí mật (khóa ký, chuỗi kết nối) lấy từ nơi quản lý bí mật, không nằm trong mã hay biến môi trường lưu lâu dài.
- Container chạy bằng người dùng không đặc quyền, hệ thống tệp chỉ đọc nếu có thể, mạng chia vùng như Mục 4.4.
- Nhật ký ứng dụng có bộ lọc xóa thông tin nhạy cảm; đồng bộ giờ chuẩn (NFR-OPS-01).

### 16.4 Kế hoạch kiểm thử bảo mật

1. Rà soát mô hình đe dọa cùng đơn vị an toàn thông tin trước khi hiện thực.
2. Rà soát mã mật mã độc lập (chữ ký mù, mã hóa phiếu, chia khóa).
3. Kiểm thử xâm nhập độc lập trước khi dùng thật (NFR-SEC-05).
4. Diễn tập đỏ về bí mật phiếu (AR-01).
5. Kiểm thử đồng thời và tải (500 phiên, 100 cuộc song song).
6. Diễn tập khôi phục và diễn tập mất phần khóa (AR-05).
7. Diễn tập toàn bộ vòng đời bằng dữ liệu giả lập ở staging, kèm `audit-verifier`.

---

## 17. Lý do lựa chọn công nghệ

### 17.1 Các công nghệ bạn đã chỉ định

| Công nghệ | Lý do chọn | Đánh đổi, lưu ý | Phương án đã cân nhắc |
|---|---|---|---|
| **React + TypeScript + Vite** | Hệ sinh thái lớn, dễ tuyển người; TypeScript cho phép dùng chung kiểu và lược đồ kiểm tra với backend; Vite build và dev nhanh, bản build tĩnh dễ cô lập và kiểm tra mã băm (hợp với SRI) | SPA phụ thuộc JavaScript; cần chú ý bảo mật chuỗi cung ứng | Vue, Svelte; Next.js (không cần tạo giao diện phía máy chủ, tăng bề mặt tấn công) |
| **Tailwind CSS** | Thống nhất thiết kế bằng token, phát triển nhanh, giao diện nhất quán giữa các cổng và mobile-first | Lớp tiện ích dài trong mã; cần quy ước thành phần | CSS Modules, thư viện thành phần dựng sẵn |
| **Node.js + Express** | Cùng ngôn ngữ với frontend (chia sẻ kiểu, lược đồ, và cả `tally-core`, `crypto`), tối giản, đội dễ nắm; hợp ràng buộc nhiều tiến trình nhỏ (Cast Gateway, workers) | Express tối giản nên **phải tự kỷ luật** cấu trúc module, kiểm tra quyền, xử lý lỗi (Mục 6.3) | NestJS, Fastify |
| **PostgreSQL** | ACID; ràng buộc duy nhất làm chốt chặn một người một phiếu; trigger cho bảng chỉ thêm và chuỗi băm; nhiều schema và vai trò DB; phân vùng bảng; JSONB cho tham số quy chế | Cần quản trị cẩn thận quyền; phân vùng và trigger cần SQL thuần | MySQL, cơ sở dữ liệu tài liệu |
| **Prisma ORM** | Kiểu an toàn từ lược đồ, di trú, năng suất; hợp TypeScript | Không mô hình hóa trigger và phân vùng; không phù hợp nạp hàng chục triệu dòng; cần nhiều client theo vai trò (Mục 7.4) | Drizzle, Knex, SQL thuần |
| **Hardhat + Solidity** (tùy chọn) | Công cụ biên dịch, kiểm thử, triển khai hợp đồng EVM thuận tiện với TypeScript; Solidity phổ biến, có nhiều tài liệu | Hardhat chỉ là công cụ phát triển, **không phải mạng production**; EVM riêng cần quyết định mạng thật (Mục 13.4); ở bài toán nhiều đơn vị có thể xét nền tảng liên minh khác | Foundry; Hyperledger Fabric (hợp liên minh nhưng ngoài danh sách công nghệ bạn nêu) |

### 17.2 Thành phần đề xuất bổ sung (cần bạn đồng ý, thay thế được)

| Thành phần | Dùng để | Vì sao | Nếu không dùng |
|---|---|---|---|
| **Parquet + DuckDB nhúng** | Truy vấn dataset 166 triệu dòng trực tiếp | Dataset đã ở Parquet; truy vấn cột trong giây; không phải nạp tất cả vào PostgreSQL | Dùng đường PostgreSQL với `COPY` (chậm hơn) |
| Hàng đợi trên PostgreSQL | Tác vụ nền | Không thêm Redis, đủ cho quy mô | Redis và hàng đợi chuyên dụng |
| Zod (hoặc tương đương) | Lược đồ kiểm tra dùng chung FE, BE | Một nguồn sự thật cho đầu vào | Tự viết kiểm tra |
| TanStack Query | Lấy dữ liệu phía FE | Cache, thử lại, trạng thái tải | Tự quản lý trạng thái |
| Vitest, Playwright | Kiểm thử đơn vị và E2E | Đồng bộ với Vite, kiểm thử trình duyệt | Công cụ khác |
| Thư viện mật mã đã kiểm định (Web Crypto; thư viện chữ ký mù RFC 9474, đường cong elliptic, chia khóa Shamir) | Mật mã client và Tally Worker | **Không tự cài thuật toán** | Không có phương án an toàn thay thế tự viết |
| OpenAPI | Hợp đồng API | Sinh kiểu, kiểm thử hợp đồng | Mô tả thủ công |
| Docker, reverse proxy | Triển khai và biên | Đồng nhất môi trường | Triển khai thủ công |

### 17.3 Những thứ cố ý **không** dùng

- **Microservice đầy đủ**: tăng độ phức tạp vận hành, không cần ở quy mô này (ADR-01).
- **JWT tự chứa cho người dùng cuối**: khó thu hồi tức thì; dùng phiên phía máy chủ (ADR-10).
- **Blockchain công khai**: vi phạm ràng buộc và không cần thiết.
- **Lưu phiếu rõ ở bất kỳ đâu trong hệ thống bầu cử thật** ngoài bộ nhớ của Tally Worker.

---

## 18. Nhật ký quyết định kiến trúc (ADR) tóm tắt

| ADR | Quyết định | Trạng thái | Hệ quả chính |
|---|---|---|---|
| ADR-01 | Modular monolith kèm ba tiến trình nền cô lập | Đề xuất | Vận hành đơn giản; cần kỷ luật ranh giới |
| ADR-02 | Hai chế độ (Election Mode, CVR Lab) dùng chung `tally-core`, tách schema và vai trò | Đề xuất | Một engine được kiểm chứng ở quy mô lớn |
| ADR-03 | Credential ẩn danh bằng chữ ký mù (phương án A làm dự phòng thí điểm) | Đề xuất, **cần xác nhận** | Bí mật phiếu mạnh; điều chỉnh diễn giải FR-CNT-02 |
| ADR-04 | Mã hóa phiếu ở trình duyệt; khóa chia ngưỡng; MVP dựng khóa trong bộ nhớ Tally Worker; P2 giải mã từng phần | Đề xuất | Không ai mở kho phiếu một mình; không loại phiếu sai lúc nộp |
| ADR-05 | Phê duyệt hai bên cài trong máy trạng thái và điều kiện nạp khóa | Đề xuất | Thực thi BR-17, BR-23 bằng cấu trúc |
| ADR-06 | Nhật ký chuỗi băm, cây Merkle, điểm kiểm hai bên ký, `audit-verifier` công khai | Đề xuất | Kiểm chứng độc lập |
| ADR-07 | Blockchain tùy chọn, chỉ mạng riêng nhiều đơn vị, chỉ băm và số đếm | Đề xuất | Thêm lớp bằng chứng, có thể tắt |
| ADR-08 | Hàng đợi trên PostgreSQL | Đề xuất | Ít thành phần; thông lượng vừa đủ |
| ADR-09 | Dataset: Parquet chỉ đọc, DuckDB nhúng, nạp có chọn lọc vào PostgreSQL | Đề xuất bổ sung | Chạy được 166 triệu dòng; cần bạn đồng ý thêm công nghệ |
| ADR-10 | Phiên phía máy chủ thay cho JWT với người dùng cuối | Đề xuất | Thu hồi tức thì |
| ADR-11 | API hợp đồng trước (OpenAPI), lược đồ kiểm tra dùng chung FE, BE | Đề xuất | Giảm lệch giữa hai phía |
| ADR-12 | Mốc thời gian thô và nhật ký phiếu theo lô | Đề xuất | Giảm tương quan; đánh đổi độ chính xác thời gian |

---

## 19. Đáp ứng yêu cầu phi chức năng và chiến lược kiểm thử

### 19.1 Ánh xạ NFR sang cơ chế

| NFR | Cơ chế kiến trúc | Cách kiểm chứng |
|---|---|---|
| NFR-SEC-01 Bí mật phiếu | Mục 11 (L1 đến L8) | Diễn tập đỏ AR-01; rà soát dữ liệu và nhật ký |
| NFR-SEC-02 Mã hóa | TLS toàn tuyến; mã hóa phiếu; mã hóa ổ đĩa và cột định danh | Quét cấu hình |
| NFR-SEC-03 Toàn vẹn kho phiếu | Chỉ thêm, Merkle, điểm kiểm | Thử sửa bằng quyền cao nhất |
| NFR-SEC-04 Đặc quyền tối thiểu | Vai trò DB tách, RBAC theo phạm vi | Kiểm thử ma trận quyền 100% |
| NFR-SEC-05 Chống tấn công phổ biến | Mục 16.1, 16.3 | Kiểm thử xâm nhập độc lập |
| NFR-SEC-06 Khóa nhiều bên | Mục 11.4 | Diễn tập nạp khóa |
| NFR-PERF-01, 02 | Cast Gateway nhẹ, giao dịch ngắn, chỉ mục phù hợp | Kiểm thử tải 500 phiên |
| NFR-PERF-03 Kiểm đếm | Tally Engine thuần hàm, đọc luồng | Chạy trên dữ liệu giả lập và CVR |
| NFR-PERF-04 Nhiều cuộc song song | Phân vùng theo cuộc bầu cử, không trạng thái chung | Kiểm thử 100 cuộc song song |
| NFR-REL-01 đến 04 | Sao lưu, outbox, thao tác nộp phiếu idempotent, diễn tập khôi phục | Diễn tập sự cố |
| NFR-USA-01 đến 03 | Mobile-first, Tailwind, kiểm tra tiếp cận | Thử nghiệm với sinh viên đại diện |
| NFR-OPS-02 Đổi quy chế không sửa mã | Tham số hóa, `ContestDefinition` | Thêm loại bầu cử mới chỉ bằng cấu hình |
| NFR-OPS-01 Giờ chuẩn | Đồng bộ giờ cho mọi thành phần | Đối chiếu sai lệch |

### 19.2 Chiến lược kiểm thử

| Tầng | Nội dung |
|---|---|
| Đơn vị | `tally-core`, quy tắc phiếu, phân quyền, máy trạng thái |
| Thuộc tính (property) | Xác định, bất biến theo hoán vị, tính cộng |
| Tích hợp | API với PostgreSQL thật, ràng buộc duy nhất, trigger chỉ thêm |
| Hợp đồng | OpenAPI so với cài đặt |
| E2E | Toàn vòng đời: thiết lập, phê duyệt, bỏ phiếu, đóng, kiểm đếm, công bố, xác minh |
| Dataset | Mốc đối chiếu Mục 14.6 trên CVR 2020 |
| Bảo mật, tải, khôi phục | Mục 16.4 |
| Hợp đồng thông minh | Kiểm thử Hardhat (Mục 13.7) |

---

## 20. Lộ trình triển khai đề xuất

| Giai đoạn | Nội dung | Tiêu chí hoàn thành |
|---|---|---|
| 0. Chốt nền tảng | Chốt giả định, cập nhật PRD theo Mục 21; quyết định ADR-03, ADR-09; chọn thư viện mật mã | Danh sách câu hỏi mở được trả lời; PRD v0.2 |
| 1. Nền tảng | Monorepo, CI, vai trò DB, auth, RBAC, nhật ký chuỗi băm | Kiểm thử ma trận quyền; nhật ký không sửa được |
| 2. Lõi bầu cử | `elections`, `voter-roll`, `candidates`, `approvals`, máy trạng thái | E2E đến bước khóa cấu hình |
| 3. Mật mã và phiếu | `keys`, `credentials`, `ballots`, Cast Gateway, Tally Worker, `tally-core` | Diễn tập bỏ phiếu và kiểm đếm bằng dữ liệu giả lập; diễn tập đỏ AR-01 |
| 4. CVR Lab MVP (song song với giai đoạn 3 sau khi có `tally-core`) | `cvr-catalog`, ingest Parquet, normalize, tabulate, validate, analytics, DuckDB | **Chạy được toàn bộ dataset; khớp các mốc ở Mục 14.6** |
| 5. Công bố và kiểm toán | `results`, biên bản, `audit-verifier`, mức công bố M0 đến M3, báo cáo | Xác minh độc lập chạy lại đúng kết quả |
| 6. Hoàn thiện | Kiểm thử xâm nhập, kiểm thử tải, diễn tập khôi phục, thí điểm cấp lớp | Báo cáo kiểm thử đạt; thí điểm thành công |
| 7. Mở rộng (P2, P3) | Giải mã ngưỡng từng phần, adapter tệp thô đa nhà sản xuất, blockchain riêng, bỏ phiếu tại điểm, mã hóa đồng hình | Theo ưu tiên của Học viện |

---

## 21. Giả định bổ sung và câu hỏi mở

### 21.1 Giả định bổ sung

| Mã | Giả định |
|---|---|
| GĐ-A10 | Khoảng làm tròn thời gian cho credential và phiếu là 15 phút (tham số); độ trễ ngẫu nhiên phía client cấu hình được |

(GĐ-A01 đến GĐ-A09 ở Mục 2.4.)

### 21.2 Câu hỏi cần bạn quyết định

| # | Câu hỏi | Ảnh hưởng |
|---|---|---|
| OQ-01 | Chấp nhận phương án credential chữ ký mù (B) hay dùng tách dữ liệu đơn giản (A) cho giai đoạn đầu? | ADR-03, độ phức tạp, mức bảo mật |
| OQ-02 | Ai là người giữ khóa, bao nhiêu người, ngưỡng bao nhiêu? | Mục 11.4, SoD-06 |
| OQ-03 | Có cho cấp lại credential khi mất không, và quy trình ngoại lệ ra sao? | Mục 8.4 |
| OQ-04 | Mức công bố được phép (M0 đến M3) và ngưỡng nhóm nhỏ k? | Mục 11.7 |
| OQ-05 | Có bật blockchain riêng không? Nếu có, những đơn vị nào vận hành nút? | Mục 13 |
| OQ-06 | Nguồn dữ liệu tham chiếu kết quả chính thức cho CVR Lab: dùng bộ cấp precinct của MIT Election Data + Science Lab hay bộ khác? | Chức năng đối soát T6 |
| OQ-07 | Đồng ý thêm Parquet và DuckDB nhúng? | ADR-09 |
| OQ-08 | Hạ tầng triển khai (tại chỗ hay đám mây của Học viện), nơi đặt dữ liệu? | NFR-OPS-03 |
| OQ-09 | Chấp nhận cập nhật PRD: FR-CNT-02 (đối soát), FR-BAL-03 (kiểm tra hợp lệ ở client và đếm), FR-BAL-08 và GĐ-16 (danh sách "chưa nhận credential")? | AR-14 |
| OQ-10 | Đưa MFA cho vai trò đặc quyền vào MVP và có yêu cầu MFA cho cử tri không? | Mục 10.1, 10.6 |
| OQ-11 | Có cần adapter đọc tệp CVR thô của các nhà sản xuất máy (P2), hay chỉ cần chạy dataset Parquet đã chuẩn hóa? | Phạm vi T1 |
| OQ-12 | Các quyền `LAB_RUN`, `LAB_VIEW` có phù hợp, hay muốn thêm vai trò nghiên cứu riêng? | GĐ-A04 |

---

## Phụ lục A. Truy vết PRD sang kiến trúc

| Nhóm yêu cầu PRD | Module chính | Nhóm API | Mục kiến trúc |
|---|---|---|---|
| FR-AUTH | `auth`, `access`, `users` | 15.1, 15.2 | 10 |
| FR-ELE | `elections`, `approvals`, `keys` | 15.3, 15.5, 15.6 | 6.5, 8.3 |
| FR-VTR | `voter-roll` | 15.4 | 7, 8.3 |
| FR-CND | `candidates` | 15.3 | 6.2 |
| FR-BAL | `credentials`, `ballots`, Cast Gateway | 15.7, 15.8 | 8.4, 11 |
| FR-CNT | `tally`, Tally Worker, `tally-core` | 15.9 | 6.4, 8.5, 12.6 |
| FR-RES | `results` | 15.10 | 8.5, 11.7 |
| FR-AUD | `audit`, `verification` | 15.11 | 12 |
| FR-ADM | `users`, cấu hình, sao lưu | 15.12 | 4.5, 16.3 |
| NFR-SEC, PERF, REL, USA, OPS | Toàn hệ thống | | 19.1 |
| Chạy dataset CVR (yêu cầu Prompt 02) | `cvr-*`, `cvr-worker` | 15.15 | 3, 9.2, 14 |

## Phụ lục B. Thuật ngữ

| Thuật ngữ | Giải thích |
|---|---|
| CVR (Cast Vote Record) | Bản ghi điện tử lựa chọn của một phiếu bầu |
| Credential ẩn danh | Bằng chứng "được phép bỏ phiếu một lần" mà máy chủ không nối được với người nhận |
| Chữ ký mù | Chữ ký của máy chủ trên giá trị mà máy chủ không nhìn thấy nội dung |
| Chia khóa ngưỡng (Shamir) | Chia khóa thành n phần, cần ít nhất t phần để dựng lại |
| Cây Merkle | Cấu trúc băm cho phép chứng minh một phần tử có trong tập mà không tiết lộ cả tập |
| Điểm kiểm (checkpoint) | Bản chụp mã băm đầu chuỗi hoặc gốc Merkle tại một thời điểm, có chữ ký |
| Outbox | Bảng hộp thư lưu sự kiện cần gửi đi, ghi cùng giao dịch nghiệp vụ |
| Revealed votes | Lựa chọn có thể suy ra danh tính khi nhóm nhỏ chọn giống nhau |
| Ballot style | Kiểu phiếu: tập các cuộc bầu một cử tri được tham gia |
| Crosswalk | Bảng đối chiếu tên đơn vị giữa hai nguồn dữ liệu |
| Độ lệch (discrepancy) | Chênh lệch tương đối giữa tổng CVR và kết quả chính thức theo ứng viên và quận |
| Permissioned chain | Mạng blockchain chỉ cho các nút được cấp phép tham gia |

## Phụ lục C. Nguồn tham khảo

- Kuriwaki, S., Reece, M., Baltz, S. và cộng sự. *Cast vote records: A database of ballots from the 2020 U.S. Election.* Scientific Data 11, 1304 (2024). DOI 10.1038/s41597-024-04017-1. Bản arXiv: 2411.05020.
- Kuriwaki, S., Reece, M. và cộng sự. *Cast vote records: A database of ballots from the 2020 U.S. Election.* Harvard Dataverse. DOI 10.7910/DVN/PQQ3KV.
- Mã nguồn xây dựng dataset của Nhóm nghiên cứu: kho `kuriwaki/cvr_harvard-mit_scripts` trên GitHub (theo bài báo).
- Baltz, S. và cộng sự. *American election results at the precinct level.* Scientific Data (2022). Bộ kết quả cấp precinct của MIT Election Data + Science Lab dùng làm nguồn đối soát trong bài báo (DOI dataset 10.7910/DVN/NT66Z3, theo danh mục tham khảo của bài báo).
- Wack, J. P. *Cast vote records common data format specification version 1.0.* NIST SP 1500-103 (2019). Tham khảo cho adapter tệp thô.
- RFC 9474: RSA Blind Signatures. RFC 9457: Problem Details for HTTP APIs.
- Kuriwaki, S., Lewis, J. B., Morse, M. *The still secret ballot: The limited privacy cost of transparent election results.* arXiv:2308.04100 (2023). Nền tảng cho phần bảo vệ riêng tư nhóm nhỏ.

*Hết tài liệu.*
