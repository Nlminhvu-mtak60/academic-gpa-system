# Bản nháp hồ sơ đánh giá tác động xử lý dữ liệu cá nhân

> **Lưu ý:** Đây là bản nháp nội dung kỹ thuật để người vận hành điền vào **mẫu chính thức** theo Nghị định 356/2025/NĐ-CP
> (hồ sơ đánh giá tác động xử lý dữ liệu cá nhân, và hồ sơ chuyển dữ liệu xuyên biên giới vì có dùng Google Gemini).
> Thời hạn, mẫu biểu và nơi nộp (Bộ Công an — A05) cần đối chiếu văn bản gốc trước khi nộp; nên nhờ người có chuyên môn
> pháp lý rà soát. Điều 38 Luật 91/2025/QH15 có quy định chuyển tiếp cho doanh nghiệp nhỏ, khởi nghiệp — cần xác định
> đơn vị vận hành có thuộc diện này không.

## 1. Thông tin bên kiểm soát và xử lý

- Tên: [điền] — Địa chỉ: [điền] — Người phụ trách bảo vệ dữ liệu: [điền] — Email: [điền]
- Hệ thống: Target GPA — ứng dụng web quản lý điểm và GPA cho sinh viên.

## 2. Chủ thể và loại dữ liệu

- Chủ thể: sinh viên (người dùng tự đăng ký), quản trị viên.
- Dữ liệu cơ bản: email, họ tên, ảnh đại diện, mã sinh viên, trường, ngành, năm nhập học, kết quả học tập, mục tiêu, nội dung
  hội thoại AI, địa chỉ IP và nhật ký truy cập.
- Dữ liệu nhạy cảm: không chủ động thu thập. Rủi ro: người dùng có thể tự nhập nội dung nhạy cảm vào ô chat AI.

## 3. Mục đích, căn cứ, thời hạn

| Mục đích | Căn cứ | Thời hạn |
|---|---|---|
| Cung cấp dịch vụ (tài khoản, tính GPA, thống kê) | Đồng ý (`privacy-policy` v1.0) | Đến khi người dùng xoá |
| Tư vấn AI, nhận dạng ảnh/PDF bảng điểm qua Google Gemini | Đồng ý riêng (`ai-processing` v1.0), rút lại được | Không lưu tại Google theo mục đích của hệ thống; hội thoại lưu tại hệ thống đến khi xoá |
| Nhật ký hệ thống, an ninh | Nghĩa vụ pháp lý (Luật An ninh mạng 116/2025/QH15, Nghị định 333/2026/NĐ-CP) | 24 tháng (tối thiểu 12) |

## 4. Bên nhận và chuyển dữ liệu xuyên biên giới

| Bên nhận | Quốc gia | Dữ liệu | Điều kiện |
|---|---|---|---|
| Google LLC — Gemini API | Hoa Kỳ | Tin nhắn chat, tóm tắt kết quả học tập, ảnh/PDF bảng điểm | Chỉ khi người dùng bật `ai-processing` |
| Google LLC — Google Sign-In | Hoa Kỳ | (Google gửi cho hệ thống) email, họ tên, mã tài khoản | Khi người dùng chọn đăng nhập Google |
| Nhà cung cấp hạ tầng: [Render / Vercel / Neon / nhà cung cấp SMTP — điền theo thực tế] | [điền khu vực máy chủ] | Toàn bộ CSDL / lưu lượng web / email | Hợp đồng dịch vụ |

> Nếu máy chủ CSDL đặt ngoài Việt Nam (ví dụ Neon Singapore), toàn bộ CSDL cũng là dữ liệu chuyển xuyên biên giới và cần
> đưa vào hồ sơ; đồng thời cần xem nghĩa vụ lưu trữ dữ liệu tại Việt Nam theo Nghị định 333/2026/NĐ-CP.

## 5. Biện pháp bảo vệ

- Kỹ thuật: HTTPS/HSTS, BCrypt, JWT 15 phút + refresh cookie HttpOnly/SameSite=Strict, rate limit, kiểm tra quyền sở hữu
  dữ liệu ở mọi truy vấn, security header, kiểm tra file upload, không lưu file bảng điểm, ghim phiên bản thư viện đã vá.
- Tổ chức: chỉ Admin được quản lý tài khoản; mọi thao tác quản trị được ghi nhật ký; quy trình ứng phó sự cố (tài liệu 03).
- Quyền chủ thể: xem/đồng ý/rút đồng ý, tải xuống dữ liệu (JSON), xoá lịch sử học tập, xoá tài khoản — ngay trong ứng dụng.

## 6. Rủi ro và biện pháp giảm thiểu

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Lộ mật khẩu / chiếm tài khoản | Cao → Thấp | Đã gỡ các cửa hậu (báo cáo 01), rate limit, token đặt lại dùng 1 lần |
| Lộ dữ liệu qua nhà cung cấp AI | Trung bình | Đồng ý riêng, tối thiểu dữ liệu gửi đi (không email/mật khẩu), cảnh báo che thông tin trên ảnh |
| Rò rỉ CSDL | Trung bình | Mật khẩu băm; nên bổ sung mã hoá at-rest của nhà cung cấp và băm refresh token |
| Lưu trữ quá hạn | Thấp | Tác vụ xoá tự động hằng ngày (`DataRetentionService`) |
