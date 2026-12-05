# Hướng dẫn Sử dụng theo Vai trò (USER_GUIDE.md)

> **Lưu ý:** Toàn bộ ví dụ dưới đây sử dụng dữ liệu giả lập phục vụ môi trường demo học thuật, không sử dụng thông tin sinh viên thật.

## 1. Sinh viên (`VOTER`)
1. **Đăng nhập**: Truy cập `/login`, nhập tài khoản sinh viên demo.
2. **Xem cuộc bầu cử**: Tại cổng `/voter`, chọn tab **Đang diễn ra** và bấm **Bỏ phiếu ngay** ở cuộc bầu cử đủ điều kiện.
3. **Chọn ứng viên & Xem lại**:
   - Thứ tự ứng viên được xáo trộn ngẫu nhiên ngay trên trình duyệt của bạn.
   - Chọn tối đa số lượng quy định (hoặc để trống nếu muốn nộp phiếu trắng), bấm **Xem lại phiếu**.
4. **Nộp phiếu & Lưu biên nhận**:
   - Bấm **Nộp phiếu chính thức** và xác nhận trong hộp thoại.
   - Trình duyệt thực hiện xin chữ ký mù cho credential ẩn danh, mã hóa phiếu và gửi tới Cast Gateway.
   - Tại màn hình **Biên nhận** (`/voter/receipt`), tải tệp `.json` chứa mã băm biên nhận để kiểm chứng sau.

## 2. Ban Tổ chức (`COMMITTEE`)
1. **Thiết lập cuộc bầu cử (`/committee/elections`)**: Tạo bản nháp (`DRAFT`), cấu hình thời gian mở/đóng, mức công bố (`M0–M3`), ngưỡng nhóm nhỏ `k`, và thêm các hạng mục (`Contests`).
2. **Quản lý ứng viên & cử tri (`/committee/candidates`, `/committee/voters`)**: Thêm ứng viên và nhập danh sách cử tri hợp lệ (chỉ chỉnh sửa được khi ở trạng thái `DRAFT`).
3. **Khóa cấu hình & Mở/Đóng phiếu**: Bấm **Đề nghị khóa cấu hình** (`LOCK_CONFIG`) để chuyển sang Giám sát viên duyệt. Sau khi `LOCKED`, Ban tổ chức có thể mở (`OPEN`) và đóng (`CLOSED`) cuộc bầu cử.
4. **Kiểm đếm (`/committee/counting`)**: Kiểm tra đối soát `R1` và khởi chạy kiểm đếm khi đủ ngưỡng phần khóa.

## 3. Giám sát viên (`SUPERVISOR`)
1. **Phê duyệt hai bên (`/supervisor/approvals`)**: Xem xét mã băm bản chụp cấu hình, yêu cầu kiểm đếm (`TALLY_START`) hoặc công bố (`PUBLISH`). Bắt buộc nhập lý do khi phê duyệt/từ chối (không được tự duyệt yêu cầu do chính mình tạo).
2. **Đối soát & Kiểm toán (`/supervisor/counting`, `/supervisor/audit`)**: Ghi nhận chênh lệch đối soát `R5` (nếu có), tra cứu nhật ký chuỗi băm và bấm **Kiểm tra toàn vẹn chuỗi băm**.

## 4. Quản trị Hệ thống (`SYSTEM_ADMIN`)
1. **Quản lý tài khoản & Phân quyền (`/admin/users`)**: Tạo tài khoản, khóa/mở khóa tài khoản vi phạm (không thể tự khóa chính mình) và gán vai trò theo cuộc bầu cử kèm số quyết định/căn cứ.
2. **Cấu hình & Sao lưu (`/admin/settings`, `/admin/audit`)**: Điều chỉnh tham số phiên, kích hoạt sao lưu mã hóa và theo dõi nhật ký kỹ thuật (không xem được nội dung phiếu bầu).
