import React from 'react';
import { LegalPageLayout } from './LegalPageLayout';
import { LEGAL_INFO } from '../../legal/legalInfo';

/**
 * Privacy notice required by the Law on Personal Data Protection (Law 91/2025/QH15) and Decree 356/2025/ND-CP.
 * Keep it in sync with what the system actually collects; bump LEGAL_INFO.policyVersion and the backend
 * ConsentTypes version when the substance changes so users are asked to consent again.
 */
export const PRIVACY_POLICY_TITLE = 'Chính sách bảo vệ dữ liệu cá nhân';

/** Body of the privacy notice, shown on its own page and in the registration dialog. */
export const PrivacyPolicyContent: React.FC = () => (
  <>
    <section>
      <h2>1. Bên kiểm soát và xử lý dữ liệu</h2>
      <p>
        {LEGAL_INFO.appName} được vận hành bởi <strong>{LEGAL_INFO.operatorName}</strong>, địa chỉ {LEGAL_INFO.operatorAddress}.
        Mọi yêu cầu liên quan đến dữ liệu cá nhân xin gửi về <strong>{LEGAL_INFO.contactEmail}</strong>.
      </p>
      <p>
        Chính sách này được xây dựng theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, Nghị định 356/2025/NĐ-CP và
        Luật An ninh mạng số 116/2025/QH15 cùng các văn bản hướng dẫn.
      </p>
    </section>

    <section>
      <h2>2. Dữ liệu cá nhân chúng tôi xử lý</h2>
      <table>
        <thead>
          <tr><th>Nhóm dữ liệu</th><th>Chi tiết</th><th>Nguồn</th></tr>
        </thead>
        <tbody>
          <tr><td>Tài khoản</td><td>Email, họ tên, mật khẩu (chỉ lưu dạng băm BCrypt), mã định danh Google nếu đăng nhập bằng Google, ảnh đại diện, ngôn ngữ và giao diện ưa thích</td><td>Bạn cung cấp / Google</td></tr>
          <tr><td>Hồ sơ sinh viên</td><td>Mã sinh viên, trường, ngành, năm nhập học, tổng tín chỉ yêu cầu</td><td>Bạn cung cấp</td></tr>
          <tr><td>Kết quả học tập</td><td>Năm học, học kỳ, môn học, tín chỉ, điểm thành phần, điểm tổng kết, GPA nhập lịch sử, mục tiêu GPA</td><td>Bạn nhập hoặc nhập từ file</td></tr>
          <tr><td>Nội dung AI Advisor</td><td>Tin nhắn bạn gửi và câu trả lời của trợ lý</td><td>Bạn cung cấp</td></tr>
          <tr><td>File bảng điểm</td><td>Ảnh/PDF/Excel bạn tải lên để nhận dạng. File chỉ được đọc để tạo bản xem trước, <strong>không được lưu</strong> trên máy chủ; chỉ các môn bạn xác nhận mới được lưu</td><td>Bạn tải lên</td></tr>
          <tr><td>Nhật ký hệ thống</td><td>Thời điểm đăng nhập/đăng xuất, đăng nhập thất bại, thay đổi mật khẩu, quyết định đồng ý, địa chỉ IP</td><td>Tự động ghi nhận</td></tr>
        </tbody>
      </table>
      <p>Chúng tôi không thu thập dữ liệu vị trí, danh bạ, dữ liệu tài chính, sinh trắc học hay dữ liệu sức khoẻ.</p>
    </section>

    <section>
      <h2>3. Mục đích xử lý</h2>
      <ul>
        <li>Tạo và quản lý tài khoản, xác thực đăng nhập, khôi phục mật khẩu.</li>
        <li>Lưu trữ, tính toán GPA, thống kê, dự đoán điểm và lập kế hoạch mục tiêu cho chính bạn.</li>
        <li>Tư vấn học tập bằng AI và nhận dạng bảng điểm từ ảnh/PDF (chỉ khi bạn đồng ý riêng, xem mục 5).</li>
        <li>Gửi thông báo trong ứng dụng và email cần thiết cho tài khoản (ví dụ email đặt lại mật khẩu).</li>
        <li>Bảo đảm an ninh hệ thống, phát hiện truy cập trái phép và đáp ứng yêu cầu của cơ quan nhà nước có thẩm quyền theo quy định pháp luật.</li>
      </ul>
      <p>Chúng tôi <strong>không bán</strong> dữ liệu cá nhân, không dùng dữ liệu cho quảng cáo và không dùng để huấn luyện mô hình AI.</p>
    </section>

    <section>
      <h2>4. Căn cứ xử lý và sự đồng ý</h2>
      <p>
        Dữ liệu được xử lý trên cơ sở <strong>sự đồng ý</strong> của bạn, được ghi nhận khi đăng ký tài khoản (kèm thời điểm, địa
        chỉ IP và phiên bản chính sách) và có thể xem lại trong <em>Cài đặt → Quyền riêng tư</em>. Việc ghi nhật ký hệ thống được
        thực hiện để tuân thủ nghĩa vụ pháp lý về an ninh mạng. Khi chính sách thay đổi nội dung quan trọng, bạn sẽ được
        hỏi lại sự đồng ý.
      </p>
    </section>

    <section>
      <h2>5. Chia sẻ dữ liệu và chuyển dữ liệu ra nước ngoài</h2>
      <ul>
        <li>
          <strong>Google LLC (Hoa Kỳ) — Gemini API:</strong> chỉ khi bạn bật đồng ý "Xử lý bằng AI", tin nhắn AI Advisor kèm tóm tắt
          kết quả học tập (GPA, tín chỉ, danh sách môn và điểm), và ảnh/PDF bảng điểm bạn tải lên được gửi tới Google Gemini để
          xử lý. Đây là hoạt động <strong>chuyển dữ liệu cá nhân xuyên biên giới</strong>. Hệ thống không gửi email hay mật khẩu
          của bạn; tuy nhiên ảnh/PDF bảng điểm có thể chứa họ tên, mã sinh viên được in sẵn trên đó, hãy cân nhắc che bớt trước khi
          tải lên. Bạn có thể rút lại đồng ý bất cứ lúc nào; khi đó các tính năng AI sẽ ngừng hoạt động với tài khoản của bạn.
        </li>
        <li>
          <strong>Google LLC — Đăng nhập Google:</strong> nếu bạn chọn đăng nhập bằng Google, chúng tôi nhận từ Google email, họ tên và
          mã định danh tài khoản Google của bạn.
        </li>
        <li>
          <strong>Nhà cung cấp hạ tầng</strong> (máy chủ ứng dụng, cơ sở dữ liệu, gửi email) lưu trữ và vận hành hệ thống theo chỉ
          dẫn của chúng tôi, không được dùng dữ liệu cho mục đích khác.
        </li>
        <li>Cơ quan nhà nước có thẩm quyền khi có yêu cầu hợp pháp theo quy định của pháp luật.</li>
      </ul>
    </section>

    <section>
      <h2>6. Thời hạn lưu trữ</h2>
      <table>
        <thead>
          <tr><th>Dữ liệu</th><th>Thời hạn</th></tr>
        </thead>
        <tbody>
          <tr><td>Tài khoản, hồ sơ, kết quả học tập, hội thoại AI</td><td>Đến khi bạn xoá (từng phần hoặc toàn bộ tài khoản)</td></tr>
          <tr><td>Nhật ký hệ thống (đăng nhập, IP...)</td><td>24 tháng rồi tự động xoá (tối thiểu 12 tháng theo Nghị định 333/2026/NĐ-CP); giữ ở dạng không gắn với tên, email sau khi tài khoản bị xoá</td></tr>
          <tr><td>Bản ghi sự đồng ý</td><td>Trong thời gian cần thiết để chứng minh sự đồng ý theo quy định</td></tr>
          <tr><td>Phiên đăng nhập</td><td>7 ngày; bản ghi phiên hết hạn được xoá sau 30 ngày</td></tr>
          <tr><td>Nhật ký lỗi kỹ thuật của máy chủ</td><td>90 ngày</td></tr>
          <tr><td>File bảng điểm tải lên</td><td>Không lưu (chỉ xử lý trong bộ nhớ)</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h2>7. Quyền của bạn</h2>
      <p>Theo Luật Bảo vệ dữ liệu cá nhân, bạn có quyền:</p>
      <ul>
        <li>Được biết về hoạt động xử lý dữ liệu (nội dung chính sách này).</li>
        <li>Đồng ý hoặc rút lại sự đồng ý — <em>Cài đặt → Quyền riêng tư</em>.</li>
        <li>Xem, truy cập và nhận bản sao dữ liệu — nút <em>Tải xuống dữ liệu cá nhân</em> (định dạng JSON).</li>
        <li>Chỉnh sửa dữ liệu — trực tiếp trong trang Hồ sơ, Năm học, Môn học.</li>
        <li>Xoá dữ liệu — <em>Xoá lịch sử học tập</em> hoặc <em>Xoá tài khoản</em>.</li>
        <li>Yêu cầu hạn chế xử lý, phản đối xử lý — gửi email tới {LEGAL_INFO.contactEmail}.</li>
        <li>Khiếu nại, tố cáo, khởi kiện và yêu cầu bồi thường thiệt hại theo quy định pháp luật.</li>
      </ul>
      <p>Các yêu cầu gửi qua email được phản hồi trong thời hạn pháp luật quy định.</p>
    </section>

    <section>
      <h2>8. Biện pháp bảo vệ</h2>
      <ul>
        <li>Kết nối được mã hoá HTTPS; mật khẩu được băm bằng BCrypt, không ai (kể cả quản trị viên) xem được mật khẩu.</li>
        <li>Phiên đăng nhập dùng token ngắn hạn và cookie HttpOnly; liên kết đặt lại mật khẩu hết hạn sau 30 phút và chỉ dùng một lần.</li>
        <li>Giới hạn tần suất đăng nhập để chống dò mật khẩu; ghi nhật ký truy cập để phát hiện bất thường.</li>
        <li>Mỗi người dùng chỉ truy cập được dữ liệu của chính mình; quyền quản trị được phân tách.</li>
      </ul>
      <p>
        Khi xảy ra sự cố vi phạm dữ liệu cá nhân, chúng tôi sẽ thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Bộ Công
        an) và cho người dùng bị ảnh hưởng theo thời hạn và thủ tục pháp luật quy định.
      </p>
    </section>

    <section>
      <h2>9. Cookie và lưu trữ trên trình duyệt</h2>
      <ul>
        <li><strong>refreshToken</strong> (cookie HttpOnly, 7 ngày): duy trì phiên đăng nhập. Bắt buộc để dịch vụ hoạt động.</li>
        <li><strong>language, theme</strong> (localStorage): ghi nhớ ngôn ngữ và giao diện bạn chọn.</li>
      </ul>
      <p>Chúng tôi không dùng cookie quảng cáo hay công cụ theo dõi của bên thứ ba.</p>
    </section>

    <section>
      <h2>10. Người dùng dưới 16 tuổi</h2>
      <p>
        Dịch vụ dành cho học sinh, sinh viên từ đủ 16 tuổi. Người dưới 16 tuổi chỉ được sử dụng khi có sự đồng ý của cha mẹ
        hoặc người giám hộ theo quy định pháp luật.
      </p>
    </section>

    <section>
      <h2>11. Thay đổi chính sách</h2>
      <p>
        Khi chính sách thay đổi, phiên bản và ngày hiệu lực ở đầu trang sẽ được cập nhật. Thay đổi về mục đích, loại dữ liệu
        hoặc bên nhận dữ liệu sẽ được thông báo và yêu cầu bạn đồng ý lại trước khi tiếp tục sử dụng.
      </p>
    </section>
  </>
);

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPageLayout title={PRIVACY_POLICY_TITLE}>
    <PrivacyPolicyContent />
  </LegalPageLayout>
);

export default PrivacyPolicyPage;
