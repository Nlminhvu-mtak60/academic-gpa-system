import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, LucideIcon, MoreHorizontal, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

export interface MobileNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Path prefixes that also belong to this item, e.g. the courses inside an academic year. */
  match?: string[];
}

interface Props {
  tabs: MobileNavItem[];
  more?: MobileNavItem[];
  accent?: 'brand' | 'red';
  onLogout: () => void;
}

const ACCENT = {
  brand: { text: 'text-brand-600 dark:text-brand-400', pill: 'bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400' },
  red: { text: 'text-red-600 dark:text-red-400', pill: 'bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400' },
};

/** Bottom tab bar shown where the sidebar is hidden; everything that does not fit opens from "More". */
export const MobileNav: React.FC<Props> = ({ tabs, more = [], accent = 'brand', onLogout }) => {
  const { language, t } = useLanguage();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const vi = language === 'vi';
  const colors = ACCENT[accent];

  const isActive = (item: MobileNavItem) =>
    [item.to, ...(item.match ?? [])].some(p => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const tabClass = (active: boolean) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
      active ? colors.text : 'text-gray-500 dark:text-gray-400'
    }`;

  return (
    <>
      <nav
        data-mobile-nav
        aria-label={vi ? 'Menu chính' : 'Main menu'}
        className="md:hidden flex h-16 shrink-0 items-stretch bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800"
      >
        {tabs.map(item => {
          const active = isActive(item);
          return (
            <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
              <item.icon className="h-5 w-5" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className={tabClass(open || more.some(isActive))}>
          <MoreHorizontal className="h-5 w-5" />
          <span>{vi ? 'Thêm' : 'More'}</span>
        </button>
      </nav>

      {open && (
        <div className="md:hidden fixed inset-0 z-[70] flex items-end bg-black/50" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={vi ? 'Thêm' : 'More'}
            onClick={e => e.stopPropagation()}
            className="w-full max-h-[85%] overflow-y-auto rounded-t-3xl bg-white dark:bg-gray-900 p-4 space-y-1 shadow-2xl"
          >
            <div className="flex items-center justify-between pl-3 pb-1">
              <span className="font-bold text-gray-900 dark:text-white">{vi ? 'Thêm' : 'More'}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={vi ? 'Đóng' : 'Close'}
                className="p-2.5 rounded-lg text-gray-500 dark:text-gray-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {more.map(item => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium ${
                  isActive(item) ? colors.pill : 'text-gray-700 dark:text-gray-300'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            ))}
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-red-600 dark:text-red-400"
            >
              <LogOut className="h-5 w-5" />
              <span>{t('logout')}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
