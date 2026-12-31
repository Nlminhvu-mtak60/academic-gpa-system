import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { onServerWaking } from '../api/serverWake';
import { useLanguage } from '../contexts/LanguageContext';

/** Tells the user the wait is the sleeping server starting up, not a broken page. */
export const ServerWakeNotice: React.FC = () => {
  const { language } = useLanguage();
  const [waking, setWaking] = useState(false);
  useEffect(() => onServerWaking(setWaking), []);

  return (
    <div role="status" className="fixed inset-x-4 top-4 z-[120] flex justify-center pointer-events-none">
      {waking && (
        <div className="flex items-center gap-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-3 text-sm font-medium text-gray-800 dark:text-gray-100 shadow-lg">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-500" />
          {language === 'vi'
            ? 'Máy chủ đang khởi động, vui lòng chờ khoảng 1 phút.'
            : 'The server is starting up, please wait about a minute.'}
        </div>
      )}
    </div>
  );
};
