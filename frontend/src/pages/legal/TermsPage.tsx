import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPageLayout } from './LegalPageLayout';
import { LEGAL_INFO } from '../../legal/legalInfo';

export const TERMS_TITLE = 'Điều khoản sử dụng';

/** Body of the terms of use. `privacyLink` replaces the link to the privacy policy (used by the registration dialog). */
export const TermsContent: React.FC<{ privacyLink?: React.ReactNode }> = ({ privacyLink }) => (
  <>
    <section>
      <h2>1. Phạm vi</h2>
      <p>
        {LEGAL_INFO.appName} là công cụ giúp sinh viên tự quản lý điểm, tính GPA, đặt mục tiêu và nhận gợi ý học tập. Khi tạo tài
        khoản, bạn đồng ý với các điều khoản này và với{' '}
        {privacyLink ?? <Link to="/privacy-policy" className="text-brand-500 hover:underline">Chính sách bảo vệ dữ liệu cá nhân</Link>}.
      </p>
    </section>

    <section>
      <h2>2. Tài khoản</h2>
      <ul>
        <li>Bạn chịu trách nhiệm về tính chính xác của thông tin cung cấp và giữ bí mật mật khẩu.</li>
        <li>Mỗi người chỉ dùng tài khoản của mình; không truy cập, thử truy cập dữ liệu của người khác.</li>
        <li>Báo ngay cho chúng tôi qua {LEGAL_INFO.contactEmail} khi nghi ngờ tài khoản bị truy cập trái phép.</li>
      </ul>
    </section>

    <section>
      <h2>3. Tính chất tham khảo của kết quả</h2>
      <p>
        GPA, xếp loại, dự đoán điểm và tư vấn AI được tính từ dữ liệu bạn nhập và chỉ mang tính <strong>tham khảo</strong>. Kết quả
        chính thức luôn theo quy chế và hệ thống của nhà trường. Câu trả lời của AI có thể sai; hãy kiểm tra lại trước khi đưa
        ra quyết định học tập.
      </p>
    </section>

    <section>
      <h2>4. Hành vi bị cấm</h2>
      <ul>
        <li>Tấn công, dò quét, gây quá tải, khai thác lỗ hổng hoặc vượt qua cơ chế bảo mật của hệ thống.</li>
        <li>Tải lên nội dung chứa mã độc, nội dung vi phạm pháp luật hoặc dữ liệu cá nhân của người khác khi chưa được phép.</li>
        <li>Sử dụng dịch vụ để làm giả, gian lận kết quả học tập.</li>
      </ul>
      <p>Tài khoản vi phạm có thể bị khoá; hành vi vi phạm pháp luật sẽ được cung cấp cho cơ quan có thẩm quyền.</p>
    </section>

    <section>
      <h2>5. Dịch vụ AI của bên thứ ba</h2>
      <p>
        Tính năng AI Advisor và nhận dạng ảnh/PDF bảng điểm sử dụng Google Gemini và chỉ hoạt động khi bạn đồng ý riêng.
        Bạn có thể dùng mọi tính năng còn lại mà không cần bật AI.
      </p>
    </section>

    <section>
      <h2>6. Chấm dứt</h2>
      <p>
        Bạn có thể xoá tài khoản bất cứ lúc nào trong <em>Cài đặt → Quyền riêng tư</em>. Chúng tôi có thể tạm ngừng hoặc chấm dứt
        dịch vụ và sẽ thông báo trước để bạn tải xuống dữ liệu của mình.
      </p>
    </section>

    <section>
      <h2>7. Luật áp dụng</h2>
      <p>Điều khoản được điều chỉnh bởi pháp luật Việt Nam. Tranh chấp được ưu tiên giải quyết bằng thương lượng.</p>
    </section>
  </>
);

export const TermsPage: React.FC = () => (
  <LegalPageLayout title={TERMS_TITLE}>
    <TermsContent />
  </LegalPageLayout>
);

export default TermsPage;
