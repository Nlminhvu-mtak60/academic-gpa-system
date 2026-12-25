# Báo cáo rà soát bảo mật — 26/10/2026

Phạm vi: backend (.NET), frontend (React/Vite), ai-service (FastAPI), cấu hình triển khai (Docker, nginx, Vercel).

## Lỗi nghiêm trọng (đã sửa)

| # | Lỗi | Hậu quả | Cách sửa |
|---|---|---|---|
| S1 | `Program.cs` đặt lại mật khẩu **mọi** tài khoản thành `Admin@123456` mỗi lần khởi động | Ai biết email là đăng nhập được mọi tài khoản | Xoá vòng lặp; admin chỉ được seed khi chưa có admin, mật khẩu lấy từ `SeedAdmin:*` (mặc định dev chỉ ở Development) |
| S2 | `LoginCommand`: mật khẩu `Admin@123456` đăng nhập được **mọi** email, tự mở khoá/khôi phục tài khoản đã khoá/xoá, tự tạo admin | Chiếm quyền mọi tài khoản | Xoá toàn bộ cửa hậu; không còn tải cả bảng Users; so sánh mật khẩu với thời gian không đổi |
| S3 | `GoogleAuthService` chấp nhận token giả `mock-google-oauth-id-token-custom:<email>:…` | Đăng nhập vào bất kỳ tài khoản nào, kể cả admin | Xoá token giả; kiểm tra `aud` khớp chính xác, `iss`, `email_verified`; thiếu ClientId thì từ chối |
| S4 | Đăng nhập Google: email chứa "admin" tự thành **Admin** | Leo thang đặc quyền | Tài khoản tự đăng ký luôn là Student |
| S5 | Đặt lại mật khẩu chấp nhận **mọi** token dài ≥ 10 ký tự | Đổi mật khẩu của bất kỳ ai | Token ký HMAC, hết hạn 30 phút, gắn với hash mật khẩu cũ (dùng 1 lần); không tiết lộ email có tồn tại |
| S6 | Tài khoản cũ vẫn mang mật khẩu `Admin@123456` (hệ quả S1) | Như S1, kể cả sau khi sửa code | `LeakedPasswordRemediationService`: ngoài Development, vô hiệu hoá mật khẩu đã lộ, thu hồi phiên |

## Lỗi cao (đã sửa)

| # | Lỗi | Cách sửa |
|---|---|---|
| H1 | Lỗi 500 trả tên và nội dung exception cho client | Trả thông báo chung, chi tiết chỉ ghi log |
| H2 | Không giới hạn số lần đăng nhập (dò mật khẩu) | Rate limit 10 request/phút/IP cho `/auth/*`, 10 request/10 phút/người cho tính năng gọi AI |
| H3 | Bất kỳ sinh viên nào cũng tạo được thang điểm toàn hệ thống (kể cả đặt làm mặc định) | `POST /grade-scales` chỉ cho Admin |
| H4 | `sync-local-data` ghi đè dữ liệu (cả hash mật khẩu, quyền) và trả `ex.ToString()` | Chỉ hoạt động ở Development, không lộ exception |
| H5 | Upload avatar tin tên file và Content-Type của client (có thể đưa lên `.html`, `.svg`) | Kiểm tra chữ ký file (PNG/JPEG/WebP), server tự đặt đuôi |
| H6 | Quyền riêng tư không hoạt động: dùng UserId làm StudentProfileId; xoá tài khoản chỉ xoá hồ sơ | Viết lại: xoá toàn bộ dữ liệu, ẩn danh hoá tài khoản; xuất đủ mọi dữ liệu |
| H7 | IP lấy thẳng từ header `X-Forwarded-For` (giả mạo được nhật ký) | Dùng ForwardedHeaders, chỉ tin proxy gần nhất |
| H8 | JWT secret mặc định công khai vẫn chạy được ở production | Ngoài Development, thiếu/ngắn/trùng secret công khai thì không khởi động |
| H9 | ai-service: API key mặc định, so sánh không an toàn, CORS `*`, `/docs` công khai | Bắt buộc key riêng ở production, `compare_digest`, bỏ CORS, tắt docs ở production |
| H10 | Thư viện có lỗ hổng: `System.IO.Packaging 6.0.0` (High), axios/follow-redirects (High), katex, react-router (Moderate) | Ghim bản vá; nâng react-router 7, katex 0.19; `npm audit`: 0 lỗ hổng |

## Trung bình (đã sửa)

- Refresh token trả trong body JSON → chỉ còn trong cookie HttpOnly, `SameSite=Strict`, đường dẫn `/api/v1/auth`.
- Refresh bắt buộc kèm access token cũ (mất phiên mỗi lần tải lại trang) → chỉ cần cookie; nếu có access token thì phải cùng người dùng.
- Phân tích bảng điểm không kiểm tra học kỳ thuộc người dùng; không giới hạn kích thước/loại file → kiểm tra quyền sở hữu, giới hạn 10MB và đuôi file theo loại.
- Thiếu security header → API: `nosniff`, `X-Frame-Options`, CSP, HSTS (production); frontend (nginx, Vercel): CSP, HSTS, `frame-ancestors 'none'`…
- Frontend gọi cứng `http://localhost:5000` và `localStorage.token` (không tồn tại) cho xuất PDF/Excel và quyền riêng tư → dùng `axiosInstance`.
- Log email trong production chứa link đặt lại mật khẩu → chỉ ghi ở Development; production gửi SMTP.
- ai-service ghi log tham số/kết quả tool (điểm số) ở mức INFO → chỉ ghi tên tool.
- Log kỹ thuật không giới hạn thời gian → giữ 90 ngày.

## Kiểm chứng

- Backend: 222/222 test pass, gồm `SecurityHardeningTests` (11 test hồi quy cho S2–S5 và consent).
- ai-service: 32/32 test pass.
- Frontend: `tsc` sạch, `vite build` thành công, `npm audit --omit=dev`: 0 lỗ hổng.
- .NET: `dotnet list package --vulnerable`: không còn package có lỗ hổng.
- Kiểm thử end-to-end trên API thật: đăng ký thiếu đồng ý → 400; refresh token không có trong body; refresh chỉ bằng cookie → 200; mật khẩu cửa hậu → 400; AI khi chưa đồng ý → 403 `consent`; token đặt lại đoán bừa → 400, token thật dùng lần 2 → 400; token Google giả → 403; rate limit → 429; xoá tài khoản rồi đăng nhập lại → 400.

## Chưa xử lý / khuyến nghị tiếp

- Refresh token đang lưu dạng gốc trong DB; nên lưu dạng băm (cần đổi schema).
- Chưa có xác minh email khi đăng ký.
- Chưa có xác thực 2 lớp cho tài khoản Admin.
- Mật khẩu chưa được kiểm tra với danh sách mật khẩu đã lộ (HIBP).
