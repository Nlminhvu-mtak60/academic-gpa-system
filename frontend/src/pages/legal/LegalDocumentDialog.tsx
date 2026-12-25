import React, { useEffect, useRef } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { LEGAL_PROSE, LegalMeta } from './LegalPageLayout';
import { PRIVACY_POLICY_TITLE, PrivacyPolicyContent } from './PrivacyPolicyPage';
import { TERMS_TITLE, TermsContent } from './TermsPage';

export type LegalDocument = 'privacy' | 'terms';

interface Props {
  document: LegalDocument;
  onClose: () => void;
  /** Switch to the other document without leaving the dialog. */
  onOpen: (document: LegalDocument) => void;
  /** "I agree": ticks the consent box on the registration form. */
  onAccept?: () => void;
  closeLabel?: string;
}

/**
 * Shows the privacy policy / terms over the registration form, so nothing the user typed is lost.
 */
export const LegalDocumentDialog: React.FC<Props> = ({ document, onClose, onOpen, onAccept, closeLabel = 'Đóng' }) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    closeRef.current?.focus();
  }, [document]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = window.document.body.style.overflow;
    window.document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const title = document === 'privacy' ? PRIVACY_POLICY_TITLE : TERMS_TITLE;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-dialog-title"
        onClick={e => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[85vh] flex flex-col bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h2 id="legal-dialog-title" className="text-xl font-extrabold text-gray-900 dark:text-white">{title}</h2>
            <LegalMeta />
            <div className="mt-3 flex gap-1 text-sm">
              {(['privacy', 'terms'] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onOpen(d)}
                  className={`px-3 py-1 rounded-full font-medium transition-colors ${
                    d === document
                      ? 'bg-brand-500 text-white'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {d === 'privacy' ? 'Chính sách dữ liệu' : 'Điều khoản'}
                </button>
              ))}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div ref={bodyRef} className={`flex-1 overflow-y-auto px-6 py-5 ${LEGAL_PROSE}`}>
          {document === 'privacy' ? (
            <PrivacyPolicyContent />
          ) : (
            <TermsContent
              privacyLink={
                <button type="button" onClick={() => onOpen('privacy')} className="text-brand-500 hover:underline">
                  Chính sách bảo vệ dữ liệu cá nhân
                </button>
              }
            />
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-6 py-4 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {closeLabel}
          </button>
          {onAccept && (
            <button
              type="button"
              onClick={() => { onAccept(); onClose(); }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600"
            >
              <CheckCircle2 className="h-4 w-4" /> Tôi đã đọc và đồng ý
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
