import React, { useEffect, useState } from 'react';
import { gpaApi, RetakeSuggestionsDto } from '../../api/gpaApi';
import { AlertTriangle, Loader2, RotateCcw, TrendingUp } from 'lucide-react';

/** Letter grade thresholds a retake can aim for (score on the 10-scale). */
const TARGETS = [
  { score: 9.0, label: 'A+' },
  { score: 8.5, label: 'A' },
  { score: 8.0, label: 'B+' },
  { score: 7.0, label: 'B' },
  { score: 6.5, label: 'C+' },
];

interface Props {
  language: string;
}

/**
 * Ranks graded courses by how much the cumulative GPA would rise if retaken at a target grade.
 */
export const RetakeSuggestions: React.FC<Props> = ({ language }) => {
  const vi = language === 'vi';
  const [targetScore, setTargetScore] = useState(8.0);
  const [data, setData] = useState<RetakeSuggestionsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    gpaApi.getRetakeSuggestions(targetScore)
      .then(res => { if (!cancelled) setData(res.data); })
      .catch(err => {
        if (!cancelled) setError(err.response?.data?.message || (vi ? 'Không tải được gợi ý.' : 'Could not load suggestions.'));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [targetScore, vi]);

  const maxGain = data?.suggestions.reduce((m, s) => Math.max(m, s.gpa10Gain), 0) || 1;

  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-gray-100 dark:border-gray-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-indigo-500" />
            {vi ? 'Nên học cải thiện môn nào?' : 'Which course should I retake?'}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xl">
            {vi
              ? 'Xếp hạng các môn theo mức GPA tích luỹ tăng thêm nếu bạn học lại và đạt điểm mục tiêu. Môn nhiều tín chỉ, điểm thấp thường có lợi nhất. Môn không tính GPA không được xét.'
              : 'Courses ranked by how much your cumulative GPA rises if you retake them and reach the target. High-credit, low-score courses usually help most. Courses excluded from GPA are skipped.'}
          </p>
        </div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 shrink-0">
          {vi ? 'Điểm mục tiêu khi học lại' : 'Target when retaking'}
          <select
            value={targetScore}
            onChange={e => setTargetScore(parseFloat(e.target.value))}
            className="block mt-1 w-full sm:w-40 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white"
          >
            {TARGETS.map(t => (
              <option key={t.score} value={t.score}>{t.label} (≥ {t.score.toFixed(1)})</option>
            ))}
          </select>
        </label>
      </div>

      {data && data.currentGpa10 !== null && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {vi ? 'GPA tích luỹ hiện tại:' : 'Current cumulative GPA:'}{' '}
          <strong className="text-gray-900 dark:text-white">{data.currentGpa10.toFixed(2)}</strong>
          {data.currentGpa4 !== null && <> · <strong className="text-gray-900 dark:text-white">{data.currentGpa4.toFixed(2)}</strong>/4</>}
        </p>
      )}

      {loading ? (
        <div className="py-10 flex justify-center text-gray-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/15 text-sm text-red-700 dark:text-red-400 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0" />{error}
        </div>
      ) : !data || data.suggestions.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          {vi
            ? `Không có môn nào dưới ${targetScore.toFixed(1)} điểm để học cải thiện.`
            : `No graded course is below ${targetScore.toFixed(1)}.`}
        </div>
      ) : (
        <ol className="space-y-3">
          {data.suggestions.map((s, i) => (
            <li key={s.courseId} className="p-4 rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/30">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-gray-400">#{i + 1}</span>
                    <span className="text-xs font-semibold text-gray-500">{s.courseCode}</span>
                    {s.isFailed && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500 text-white uppercase">
                        {vi ? 'Trượt – cần học lại' : 'Failed'}
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-gray-900 dark:text-white truncate">{s.courseName}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {s.credits} {vi ? 'tín chỉ' : 'credits'} · {vi ? 'hiện tại' : 'now'} {s.currentScore.toFixed(1)}
                    {s.currentLetterGrade ? ` (${s.currentLetterGrade})` : ''} → {data.targetScore.toFixed(1)} ({data.targetLetterGrade})
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1 justify-end">
                    <TrendingUp className="h-4 w-4" />+{s.gpa10Gain.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    GPA {s.newGpa10.toFixed(2)} · {s.newGpa4.toFixed(2)}/4 (+{s.gpa4Gain.toFixed(2)})
                  </p>
                </div>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.max(4, (s.gpa10Gain / maxGain) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="text-[11px] text-gray-400 leading-relaxed">
        {vi
          ? 'Tính theo cách lấy điểm cao nhất giữa các lần học. Quy định học cải thiện (điều kiện điểm, số lần, học phí) khác nhau giữa các trường — hãy kiểm tra quy chế của trường bạn.'
          : 'Uses the best attempt per course. Retake rules (eligibility, attempts, fees) differ by university — check your regulations.'}
      </p>
    </div>
  );
};
