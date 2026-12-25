import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, ArrowLeft } from 'lucide-react';
import { LEGAL_INFO } from '../../legal/legalInfo';

/** Typography for legal documents (shared by the standalone pages and the registration dialog). */
export const LEGAL_PROSE =
  'space-y-8 text-[15px] leading-relaxed text-gray-700 dark:text-gray-300 ' +
  '[&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-gray-900 dark:[&_h2]:text-white [&_h2]:mb-3 ' +
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_p]:my-2 ' +
  '[&_table]:w-full [&_table]:text-sm [&_td]:border [&_td]:border-gray-200 dark:[&_td]:border-gray-700 [&_td]:p-2 ' +
  '[&_th]:border [&_th]:border-gray-200 dark:[&_th]:border-gray-700 [&_th]:p-2 [&_th]:bg-gray-100 dark:[&_th]:bg-gray-800 [&_th]:text-left';

/** Version and effective date line. */
export const LegalMeta: React.FC = () => (
  <p className="mt-2 text-sm text-gray-500">
    Phiên bản {LEGAL_INFO.policyVersion} · Có hiệu lực từ {LEGAL_INFO.effectiveDate}
  </p>
);

/** Goes back to the previous page of this tab (e.g. the registration form), or to the app when opened directly. */
const BackButton: React.FC = () => {
  const navigate = useNavigate();
  // React Router stores the position in this tab's history; idx 0 means the document was opened directly
  const canGoBack = (window.history.state?.idx ?? 0) > 0;
  return (
    <button
      type="button"
      onClick={() => (canGoBack ? navigate(-1) : navigate('/'))}
      className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 inline-flex items-center gap-1"
    >
      <ArrowLeft className="h-4 w-4" /> {canGoBack ? 'Quay lại' : 'Về ứng dụng'}
    </button>
  );
};

/** Public layout for legal documents (readable without signing in). */
export const LegalPageLayout: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
      <div className="mx-auto max-w-3xl px-4 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-brand-600 dark:text-brand-400">
          <BookOpen className="h-5 w-5" />
          <span>{LEGAL_INFO.appName}</span>
        </Link>
        <BackButton />
      </div>
    </header>
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">{title}</h1>
      <LegalMeta />
      <div className={`mt-8 ${LEGAL_PROSE}`}>
        {children}
      </div>
    </main>
  </div>
);

export default LegalPageLayout;
