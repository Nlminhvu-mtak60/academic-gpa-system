# Quy trình ứng phó sự cố vi phạm dữ liệu cá nhân

Áp dụng khi có (hoặc nghi ngờ có) truy cập trái phép, rò rỉ, mất, sửa đổi trái phép dữ liệu cá nhân.

## 1. Phát hiện và ghi nhận (ngay lập tức)
- Ghi lại: thời điểm phát hiện, người phát hiện, dấu hiệu, hệ thống bị ảnh hưởng.
- Nguồn kiểm tra: nhật ký hoạt động (`UserActivityLogs`: đăng nhập, đăng nhập thất bại, đặt lại mật khẩu…), log máy chủ
  (`logs/gpa-api-*.log`), log nhà cung cấp hạ tầng.

## 2. Khoanh vùng (trong vài giờ đầu)
- Đổi ngay các secret có thể bị lộ: `Jwt__Secret` (làm mọi access token mất hiệu lực), `AI_SERVICE_API_KEY`,
  `GEMINI_API_KEY`, mật khẩu CSDL, mật khẩu SMTP.
- Thu hồi phiên: xoá/thu hồi bản ghi bảng `RefreshTokens` của tài khoản liên quan (hoặc toàn bộ).
- Khoá tài khoản bị chiếm quyền qua trang Admin.
- Giữ nguyên log và bản sao CSDL tại thời điểm sự cố để điều tra.

## 3. Đánh giá
- Loại dữ liệu và số người bị ảnh hưởng, khả năng gây hại, nguyên nhân.

## 4. Thông báo
- **Cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Bộ Công an — Cục A05)**: thông báo theo mẫu và thời hạn quy định tại Luật
  91/2025/QH15 và Nghị định 356/2025/NĐ-CP (đối chiếu văn bản gốc để xác định chính xác thời hạn).
- **Người dùng bị ảnh hưởng**: qua email và thông báo trong ứng dụng (trang Admin → Thông báo → gửi toàn hệ thống):
  sự việc, dữ liệu liên quan, việc hệ thống đã làm, việc người dùng nên làm (đổi mật khẩu…), đầu mối liên hệ.
- Sự cố an ninh mạng nghiêm trọng: báo cáo theo Luật An ninh mạng 116/2025/QH15 và Nghị định 333/2026/NĐ-CP.

## 5. Khắc phục và rút kinh nghiệm
- Vá lỗ hổng, thêm test hồi quy, cập nhật `01-bao-cao-ra-soat-bao-mat.md`.
- Lưu biên bản sự cố (thời gian, diễn biến, quyết định, thông báo đã gửi) tối thiểu theo thời hạn lưu nhật ký.
