# Checklist trước khi mở cho người dùng khác

## Bắt buộc
- [ ] Điền thông tin người vận hành và email liên hệ trong `frontend/src/legal/legalInfo.ts`.
- [ ] Đặt biến môi trường cho backend (không dùng giá trị mặc định):
  - `Jwt__Secret` — chuỗi ngẫu nhiên ≥ 32 ký tự (backend từ chối khởi động nếu thiếu).
  - `AiService__ApiKey` và `AI_SERVICE_API_KEY` (ai-service, kèm `APP_ENV=production`) — cùng một chuỗi ngẫu nhiên ≥ 24 ký tự.
  - `SeedAdmin__Email`, `SeedAdmin__Password` — tài khoản admin đầu tiên.
  - `Google__ClientId` (nếu dùng đăng nhập Google) và thêm tên miền mới vào Google Cloud Console.
  - `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, `Smtp__From` — để gửi email đặt lại mật khẩu.
  - `App__FrontendBaseUrl` — địa chỉ website (dùng trong link email).
  - `CORS_ORIGINS` — tên miền frontend.
  - `GEMINI_API_KEY` (dùng chung cho backend và ai-service).
- [ ] Khởi động lần đầu ở production: tác vụ tự động vô hiệu hoá mọi mật khẩu `Admin@123456` còn sót (xem log cảnh báo);
      thông báo cho người dùng cũ dùng "Quên mật khẩu".
- [ ] Hoàn thiện và nộp hồ sơ đánh giá tác động xử lý dữ liệu + chuyển dữ liệu xuyên biên giới (`02-...md`) theo mẫu chính thức.
- [ ] Chọn vị trí máy chủ CSDL và rà soát nghĩa vụ lưu trữ tại Việt Nam (Nghị định 333/2026/NĐ-CP).
- [ ] Nhờ người có chuyên môn pháp lý rà soát Chính sách bảo vệ dữ liệu cá nhân và Điều khoản sử dụng.

## Nên làm
- [ ] Bật mã hoá ổ đĩa / sao lưu mã hoá ở nhà cung cấp CSDL.
- [ ] Thiết lập sao lưu định kỳ và thử khôi phục.
- [ ] Xác minh email khi đăng ký; xác thực 2 lớp cho Admin.

## Khi thay đổi chính sách
1. Sửa nội dung `PrivacyPolicyPage.tsx` / `TermsPage.tsx`, tăng `policyVersion` và `effectiveDate` trong `legalInfo.ts`.
2. Tăng phiên bản tương ứng trong `backend/.../Features/Privacy/ConsentTypes.cs` → mọi người dùng được hỏi đồng ý lại.
