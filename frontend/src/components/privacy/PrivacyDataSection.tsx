import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Shield, Trash2, Loader2 } from 'lucide-react';
import { privacyApi, ConsentStatus, ConsentType } from '../../api/privacyApi';
import { useAuth } from '../../contexts/AuthContext';

const CONSENT_LABELS: Record<ConsentType, { title: string; description: string; required: boolean }> = {
  'privacy-policy': {
    title: 'Xử lý dữ liệu để cung cấp dịch vụ',
    description: 'Lưu và tính toán dữ liệu tài khoản, điểm số, mục tiêu của bạn. Bắt buộc để sử dụng ứng dụng; rút lại đồng ý tương đương ngừng sử dụng (hãy xoá tài khoản bên dưới).',
    required: true,
  },
  'ai-processing': {
    title: 'Xử lý bằng AI (Google Gemini, máy chủ ở nước ngoài)',
    description: 'Gửi dữ liệu học tập, tin nhắn AI Advisor và ảnh/PDF bảng điểm tới Google Gemini để tư vấn và nhận dạng bảng điểm. Có thể bật/tắt bất kỳ lúc nào.',
    required: false,
  },
};

/**
 * Data subject rights (Law 91/2025/QH15): view/withdraw consent, export data, erase academic history or the account.
 */
export const PrivacyDataSection: React.FC = () => {
  const { logout } = useAuth();
  const [consents, setConsents] = useState<ConsentStatus[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    privacyApi.getConsents().then(setConsents).catch(() => setConsents([]));
  }, []);

  const run = async (key: string, action: () => Promise<void>, successText?: string) => {
    setBusy(key);
    setMessage(null);
    try {
      await action();
      if (successText) setMessage({ type: 'success', text: successText });
    } catch {
      setMessage({ type: 'error', text: 'Thao tác không thành công. Vui lòng thử lại.' });
    } finally {
      setBusy(null);
    }
  };

  const toggleConsent = (status: ConsentStatus) =>
    run(`consent-${status.type}`, async () => {
      setConsents(await privacyApi.updateConsent(status.type, !status.granted));
    }, status.granted ? 'Đã rút lại sự đồng ý.' : 'Đã ghi nhận sự đồng ý.');

  const deleteHistory = () => {
    if (!window.confirm('Xoá vĩnh viễn toàn bộ năm học, học kỳ, môn học và điểm? Thao tác này không thể hoàn tác.')) return;
    run('history', async () => {
      await privacyApi.deleteAcademicHistory();
      window.location.reload();
    });
  };

  const deleteAccount = () => {
    if (!window.confirm('Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu cá nhân? Thao tác này không thể hoàn tác.')) return;
    run('account', async () => {
      await privacyApi.deleteAccount();
      try {
        await logout();
      } finally {
        window.location.href = '/login';
      }
    });
  };

  return (
    <div id="privacy-section" className="rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-gray-100 dark:border-gray-800">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Shield className="h-5 w-5 text-red-500" />
          <span>Quyền riêng tư & Dữ liệu cá nhân</span>
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Thực hiện các quyền của bạn theo Luật Bảo vệ dữ liệu cá nhân. Xem{' '}
          <Link to="/privacy-policy" className="text-brand-500 hover:underline">Chính sách bảo vệ dữ liệu cá nhân</Link>.
        </p>
      </div>

      <div className="p-6 space-y-6">
        {message && (
          <div className={`text-sm rounded-lg px-3 py-2 ${message.type === 'success' ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400' : 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400'}`}>
            {message.text}
          </div>
        )}

        {/* Consents */}
        <div className="space-y-4 pb-3 border-b border-gray-50 dark:border-gray-800/40">
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Sự đồng ý xử lý dữ liệu</p>
          {consents.map((status) => {
            const label = CONSENT_LABELS[status.type];
            if (!label) return null;
            return (
              <div key={status.type} className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-800 dark:text-gray-200">{label.title}</p>
                  <p className="text-xs text-gray-500 mt-1 max-w-xl">{label.description}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {status.granted
                      ? `Đã đồng ý (phiên bản ${status.grantedVersion})${status.decidedAt ? ` lúc ${new Date(status.decidedAt).toLocaleString('vi-VN')}` : ''}`
                      : 'Chưa đồng ý'}
                  </p>
                </div>
                {!label.required && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => toggleConsent(status)}
                    className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium text-sm whitespace-nowrap disabled:opacity-60"
                  >
                    {busy === `consent-${status.type}` ? <Loader2 className="h-4 w-4 animate-spin" /> : status.granted ? 'Rút lại đồng ý' : 'Đồng ý'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Export Data */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 border-b border-gray-50 dark:border-gray-800/40">
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Tải xuống dữ liệu cá nhân</p>
            <p className="text-xs text-gray-500 mt-1">Toàn bộ dữ liệu hệ thống đang lưu về bạn (định dạng JSON).</p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => run('export', privacyApi.exportPersonalData)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium text-sm transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {busy === 'export' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>Tải xuống</span>
          </button>
        </div>

        {/* Delete Academic History */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 border-b border-gray-50 dark:border-gray-800/40">
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Xoá lịch sử học tập</p>
            <p className="text-xs text-gray-500 mt-1">Xoá vĩnh viễn năm học, học kỳ, môn học và điểm. Tài khoản vẫn được giữ.</p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={deleteHistory}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 font-medium text-sm transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {busy === 'history' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            <span>Xoá lịch sử</span>
          </button>
        </div>

        {/* Delete Account */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3">
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Xoá tài khoản</p>
            <p className="text-xs text-gray-500 mt-1">
              Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu cá nhân. Riêng nhật ký truy cập (thời gian, địa chỉ IP) được giữ
              ẩn danh theo thời hạn luật định rồi tự động xoá.
            </p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={deleteAccount}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-sm transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {busy === 'account' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            <span>Xoá tài khoản</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrivacyDataSection;
