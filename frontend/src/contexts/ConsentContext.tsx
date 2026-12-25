import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { LegalDocumentDialog, LegalDocument } from '../pages/legal/LegalDocumentDialog';
import { ShieldCheck, Sparkles, Loader2 } from 'lucide-react';
import { privacyApi, ConsentStatus } from '../api/privacyApi';
import { useAuth } from './AuthContext';

interface ConsentContextType {
  /** Resolves true when AI processing consent is (or has just been) granted; asks the user if needed. */
  requireAiConsent: () => Promise<boolean>;
}

const ConsentContext = createContext<ConsentContextType>({ requireAiConsent: async () => false });

export const useConsent = () => useContext(ConsentContext);

const Dialog: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
    <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-950/30 text-brand-500">{icon}</div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
      </div>
      {children}
    </div>
  </div>
);

/**
 * Enforces the consents required by the Law on Personal Data Protection inside the signed-in area:
 * - the current privacy policy must be accepted before using the app (older accounts, Google sign-ups);
 * - AI processing (cross-border transfer to Google Gemini) is asked for separately, right before it is needed.
 */
export const ConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { logout } = useAuth();
  const [consents, setConsents] = useState<ConsentStatus[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [aiPromptOpen, setAiPromptOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocument | null>(null);
  const aiResolver = useRef<((granted: boolean) => void) | null>(null);

  useEffect(() => {
    privacyApi.getConsents().then(setConsents).catch(() => setConsents([]));
  }, []);

  const isGranted = (type: ConsentStatus['type']) => consents?.find((c) => c.type === type)?.granted ?? false;
  const policyMissing = consents !== null && consents.length > 0 && !isGranted('privacy-policy');

  const grant = async (type: ConsentStatus['type']) => {
    setSaving(true);
    try {
      setConsents(await privacyApi.updateConsent(type, true));
      return true;
    } catch {
      return false;
    } finally {
      setSaving(false);
    }
  };

  const requireAiConsent = useCallback(async () => {
    if (consents?.find((c) => c.type === 'ai-processing')?.granted) {
      return true;
    }
    setAiPromptOpen(true);
    return new Promise<boolean>((resolve) => {
      aiResolver.current = resolve;
    });
  }, [consents]);

  const closeAiPrompt = async (accept: boolean) => {
    const granted = accept ? await grant('ai-processing') : false;
    setAiPromptOpen(false);
    aiResolver.current?.(granted);
    aiResolver.current = null;
  };

  return (
    <ConsentContext.Provider value={{ requireAiConsent }}>
      {children}

      {policyMissing && (
        <Dialog icon={<ShieldCheck className="h-6 w-6" />} title="Cập nhật về bảo vệ dữ liệu cá nhân">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Để tiếp tục sử dụng, vui lòng đọc và đồng ý với{' '}
            <button type="button" onClick={() => setLegalDoc('privacy')} className="text-brand-500 hover:underline">Chính sách bảo vệ dữ liệu cá nhân</button>{' '}
            và <button type="button" onClick={() => setLegalDoc('terms')} className="text-brand-500 hover:underline">Điều khoản sử dụng</button>. Chính sách mô tả
            dữ liệu nào được thu thập, dùng vào việc gì, lưu bao lâu và các quyền của bạn.
          </p>
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-2">
            <button type="button" onClick={() => logout()} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
              Không đồng ý, đăng xuất
            </button>
            <button type="button" disabled={saving} onClick={() => grant('privacy-policy')} className="px-4 py-2 rounded-lg text-sm font-semibold bg-brand-500 hover:bg-brand-600 text-white disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Tôi đồng ý
            </button>
          </div>
        </Dialog>
      )}

      {legalDoc && <LegalDocumentDialog document={legalDoc} onOpen={setLegalDoc} onClose={() => setLegalDoc(null)} />}

      {aiPromptOpen && (
        <Dialog icon={<Sparkles className="h-6 w-6" />} title="Cho phép xử lý bằng AI?">
          <div className="text-sm text-gray-600 dark:text-gray-300 space-y-2">
            <p>
              Tính năng này gửi dữ liệu tới <strong>Google Gemini</strong> (máy chủ đặt ở nước ngoài) để xử lý:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>AI Advisor: câu hỏi của bạn kèm tóm tắt GPA, tín chỉ, danh sách môn và điểm.</li>
              <li>Nhận dạng bảng điểm: ảnh/PDF bạn tải lên (có thể chứa họ tên, mã sinh viên in trên đó).</li>
            </ul>
            <p>
              Email và mật khẩu không bao giờ được gửi. Bạn có thể rút lại đồng ý trong <em>Cài đặt → Quyền riêng tư</em>. Chi tiết
              tại <button type="button" onClick={() => setLegalDoc('privacy')} className="text-brand-500 hover:underline">Chính sách bảo vệ dữ liệu cá nhân</button>.
            </p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-2">
            <button type="button" onClick={() => closeAiPrompt(false)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
              Không đồng ý
            </button>
            <button type="button" disabled={saving} onClick={() => closeAiPrompt(true)} className="px-4 py-2 rounded-lg text-sm font-semibold bg-brand-500 hover:bg-brand-600 text-white disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Đồng ý và tiếp tục
            </button>
          </div>
        </Dialog>
      )}
    </ConsentContext.Provider>
  );
};
