import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { KeyRound, AlertCircle, CheckCircle2, ArrowLeft, Eye, EyeOff } from 'lucide-react';

const PASSWORD_RULES = [
  { test: (p: string) => p.length >= 8, label: 'Ít nhất 8 ký tự' },
  { test: (p: string) => /[A-Z]/.test(p), label: 'Có chữ in hoa' },
  { test: (p: string) => /[a-z]/.test(p), label: 'Có chữ thường' },
  { test: (p: string) => /[0-9]/.test(p), label: 'Có chữ số' },
  { test: (p: string) => /[^a-zA-Z0-9]/.test(p), label: 'Có ký tự đặc biệt' },
];

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') ?? '';
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PASSWORD_RULES.every((rule) => rule.test(password))) {
      setError('Mật khẩu mới chưa đáp ứng đủ yêu cầu.');
      return;
    }
    if (password !== confirm) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await authApi.resetPassword({ email, token, newPassword: password });
      setDone(true);
    } catch {
      setError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!email || !token) {
    return (
      <div className="bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 text-center space-y-4">
        <p className="text-gray-700 dark:text-gray-300">Liên kết đặt lại mật khẩu không hợp lệ.</p>
        <Link to="/forgot-password" className="text-brand-500 font-medium hover:underline">Yêu cầu liên kết mới</Link>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Đặt lại mật khẩu</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Tài khoản: {email}</p>
      </div>

      {done ? (
        <div className="space-y-6 text-center">
          <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400 text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>Đã đặt lại mật khẩu. Tất cả phiên đăng nhập cũ đã bị đăng xuất.</span>
          </div>
          <Link to="/login" className="inline-block w-full py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-semibold rounded-lg">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 text-sm">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mật khẩu mới</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><KeyRound className="h-5 w-5" /></span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500 outline-none"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
              {PASSWORD_RULES.map((rule) => (
                <li key={rule.label} className={rule.test(password) ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}>
                  {rule.test(password) ? '✓' : '•'} {rule.label}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nhập lại mật khẩu mới</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 text-white font-semibold rounded-lg shadow-lg"
          >
            {submitting ? '...' : 'Đặt mật khẩu mới'}
          </button>
        </form>
      )}

      <div className="text-center mt-6 text-sm">
        <Link to="/login" className="inline-flex items-center gap-1 font-medium text-brand-500 hover:text-brand-600">
          <ArrowLeft className="h-4 w-4" /> Quay lại đăng nhập
        </Link>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
