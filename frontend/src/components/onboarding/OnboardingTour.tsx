import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BarChart3, CalendarPlus, Camera, MessageCircle, Sparkles, Target, Upload, X, ZoomIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePet } from '../../contexts/PetContext';
import { OwlSvg } from '../pet/OwlSvg';
import { getPetMeta } from '../pet/petCatalog';
import { restPose } from '../pet/owlEngine';
import { TOUR_STEPS, TourStep } from './tourSteps';

const WAVING_OWL = { ...restPose(), eyes: 'happy' as const, wingR: 115, beak: 0.3, headTilt: 6, effect: 'sparkles' as const, effectTime: 0.6 };

interface Props {
  onFinish: () => void;
}

/**
 * First-login product tour: annotated screenshots of each part of the app, then quick-start actions.
 */
export const OnboardingTour: React.FC<Props> = ({ onFinish }) => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const pet = usePet();
  const navigate = useNavigate();
  const vi = language === 'vi';
  const [index, setIndex] = useState(0);
  const [activePin, setActivePin] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;

  const go = useCallback((to: number) => {
    setIndex(Math.max(0, Math.min(TOUR_STEPS.length - 1, to)));
    setActivePin(null);
    setZoomed(false);
  }, []);

  // Preload every screenshot so steps switch instantly
  useEffect(() => {
    TOUR_STEPS.forEach(s => {
      if (s.image) {
        const img = new Image();
        img.src = s.image;
      }
    });
  }, []);

  useEffect(() => {
    nextRef.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFinish();
      else if (e.key === 'ArrowRight' && !last) go(index + 1);
      else if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [index, last, go, onFinish]);

  const finishAnd = (action: () => void) => {
    onFinish();
    action();
  };

  const text = (s: TourStep) => (vi ? s.vi : s.en);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="w-full h-full sm:h-auto sm:max-h-[94vh] max-w-[1120px] flex flex-col bg-white dark:bg-gray-900 sm:rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* header: progress + skip */}
        <div className="flex items-center gap-4 px-5 sm:px-7 pt-4 pb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 shrink-0">
            {vi ? 'Hướng dẫn nhanh' : 'Quick tour'} · {index + 1}/{TOUR_STEPS.length}
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
            <div className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${((index + 1) / TOUR_STEPS.length) * 100}%` }} />
          </div>
          <button
            type="button"
            onClick={onFinish}
            className="text-sm font-medium text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 inline-flex items-center gap-1 shrink-0"
          >
            {vi ? 'Bỏ qua' : 'Skip'} <X className="h-4 w-4" />
          </button>
        </div>

        {/* body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 pb-2">
          {step.id === 'welcome' ? (
            <div className="grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] gap-6 md:gap-10 items-center py-4 md:py-8">
              <div className="flex justify-center">
                <div className="relative rounded-full bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/40 dark:to-orange-950/30 p-8 md:p-10">
                  <OwlSvg pose={WAVING_OWL} width={170} title={pet?.settings.name ?? 'Cú Mít'} species={pet?.settings.species} />
                </div>
              </div>
              <div>
                <h2 id="tour-title" className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  {vi
                    ? `Chào ${user?.firstName ?? 'bạn'}! Mình là ${pet?.settings.name ?? 'Cú Mít'} ${getPetMeta(pet?.settings.species).emoji}`
                    : `Hi ${user?.firstName ?? 'there'}! I'm ${pet?.settings.name ?? 'Mit the Owl'} ${getPetMeta(pet?.settings.species).emoji}`}
                </h2>
                <p className="mt-2 text-gray-600 dark:text-gray-300">
                  {vi
                    ? 'Target GPA giúp bạn quản lý điểm, tính GPA tự động và lên kế hoạch đạt mục tiêu tốt nghiệp. Mình sẽ dẫn bạn đi một vòng trong khoảng 1 phút nhé.'
                    : 'Target GPA tracks your scores, computes your GPA automatically and plans your graduation goal. Let me show you around — about a minute.'}
                </p>
                <div className="mt-6 grid sm:grid-cols-2 gap-3">
                  {[
                    { icon: BarChart3, vi: ['GPA tự động', 'Hệ 10, hệ 4, xếp loại, theo kỳ, năm và toàn khoá.'], en: ['Automatic GPA', '10 and 4-point scales, by term, year and program.'] },
                    { icon: Camera, vi: ['Nhập điểm từ ảnh', 'Chụp bảng điểm, AI điền sẵn các môn cho bạn.'], en: ['Import from a photo', 'Snap your transcript, AI fills in the courses.'] },
                    { icon: Target, vi: ['Mục tiêu & dự đoán', 'Cần thi bao nhiêu, học lại môn nào lợi nhất.'], en: ['Goals & predictions', 'What you need on finals, which retake helps most.'] },
                    { icon: MessageCircle, vi: [`Hỏi ${pet?.settings.name ?? 'Cú Mít'}`, 'Tư vấn học tập dựa trên điểm thật của bạn.'], en: ['Ask your companion', 'Study advice based on your real record.'] },
                  ].map(f => (
                    <div key={f.vi[0]} className="flex gap-3 p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800">
                      <div className="p-2 h-fit rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                        <f.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-900 dark:text-white">{vi ? f.vi[0] : f.en[0]}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{vi ? f.vi[1] : f.en[1]}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : step.id === 'start' ? (
            <div className="py-6 md:py-10 text-center">
              <div className="flex justify-center">
                <OwlSvg pose={{ ...WAVING_OWL, prop: 'partyhat', wingL: 100, wingR: 100 }} width={120} species={pet?.settings.species} />
              </div>
              <h2 id="tour-title" className="mt-2 text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{text(step).title}</h2>
              <p className="mt-2 text-gray-600 dark:text-gray-300">
                {vi ? 'Bắt đầu bằng một trong các cách sau. Bạn có thể xem lại hướng dẫn này trong Cài đặt.' : 'Pick a way to start. You can replay this tour from Settings.'}
              </p>
              <div className="mt-8 grid sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-left">
                {[
                  {
                    icon: CalendarPlus,
                    title: vi ? 'Tạo năm học đầu tiên' : 'Add your first year',
                    text: vi ? 'Thêm năm, học kỳ rồi nhập môn và điểm.' : 'Add a year, semesters, then courses and scores.',
                    action: () => navigate('/academic-years'),
                  },
                  {
                    icon: Upload,
                    title: vi ? 'Nhập năm đã học' : 'Import past years',
                    text: vi ? 'Chỉ cần tín chỉ và GPA của các kỳ đã học xong.' : 'Just the credits and GPA of finished terms.',
                    action: () => navigate('/academic-years'),
                  },
                  {
                    icon: Sparkles,
                    title: vi ? 'Hỏi Cú Mít' : 'Ask the owl',
                    text: vi ? 'Chưa biết bắt đầu từ đâu? Hỏi mình nhé!' : 'Not sure where to start? Ask me!',
                    action: () => pet?.emit({ type: 'open', prompt: vi ? 'Mình mới dùng app, nên bắt đầu nhập dữ liệu thế nào?' : 'I am new here, how should I start entering my data?' }),
                  },
                ].map(c => (
                  <button
                    key={c.title}
                    type="button"
                    onClick={() => finishAnd(c.action)}
                    className="group p-5 rounded-2xl border border-gray-200 dark:border-gray-800 hover:border-indigo-400 hover:shadow-lg hover:-translate-y-0.5 transition-all text-left bg-white dark:bg-gray-900"
                  >
                    <div className="p-2.5 w-fit rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <c.icon className="h-5 w-5" />
                    </div>
                    <p className="mt-3 font-bold text-gray-900 dark:text-white">{c.title}</p>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{c.text}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-5 lg:gap-7 py-2">
              {/* annotated screenshot */}
              <div>
                <div className="relative overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700 shadow-lg bg-gray-100 dark:bg-gray-800 aspect-[16/10]">
                  <div
                    className="absolute inset-0 transition-transform duration-500 ease-out"
                    style={{
                      transform: zoomed && activePin !== null ? 'scale(1.9)' : 'scale(1)',
                      transformOrigin: activePin !== null ? `${step.pins[activePin].x}% ${step.pins[activePin].y}%` : '50% 50%',
                    }}
                  >
                    <img src={step.image} alt={text(step).title} className="w-full h-full object-cover select-none" draggable={false} />
                    {step.pins.map((pin, i) => {
                      const active = activePin === i;
                      return (
                        <button
                          key={i}
                          type="button"
                          onMouseEnter={() => !zoomed && setActivePin(i)}
                          onFocus={() => !zoomed && setActivePin(i)}
                          onClick={() => {
                            setZoomed(z => !(z && activePin === i));
                            setActivePin(i);
                          }}
                          aria-label={`${i + 1}. ${(vi ? pin.vi : pin.en).title}`}
                          className="absolute -translate-x-1/2 -translate-y-1/2"
                          style={{ left: `${Math.min(97, Math.max(3, pin.x))}%`, top: `${Math.min(95, Math.max(5, pin.y))}%` }}
                        >
                          {active && <span className="absolute inset-0 rounded-full bg-amber-400 animate-ping opacity-60" />}
                          <span
                            className={`relative flex items-center justify-center rounded-full text-white font-black shadow-lg ring-[3px] ring-white transition-all ${
                              active ? 'h-8 w-8 text-sm bg-amber-500' : 'h-7 w-7 text-xs bg-indigo-600 hover:bg-indigo-500'
                            }`}
                            style={zoomed ? { transform: 'scale(0.55)' } : undefined}
                          >
                            {i + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {zoomed && (
                    <button
                      type="button"
                      onClick={() => setZoomed(false)}
                      className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 text-white text-xs font-semibold"
                    >
                      {vi ? 'Thu nhỏ' : 'Zoom out'}
                    </button>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-gray-400 flex items-center gap-1">
                  <ZoomIn className="h-3.5 w-3.5" />
                  {vi ? 'Bấm vào số trên ảnh hoặc ghi chú bên cạnh để phóng to vùng đó. Ảnh minh hoạ dùng dữ liệu mẫu.' : 'Click a number or a note to zoom in. Screenshots use sample data.'}
                </p>
              </div>

              {/* notes */}
              <div className="min-w-0">
                <h2 id="tour-title" className="text-2xl font-black text-gray-900 dark:text-white">{text(step).title}</h2>
                <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-300">{text(step).body}</p>
                <ol className="mt-4 space-y-1.5">
                  {step.pins.map((pin, i) => {
                    const t = vi ? pin.vi : pin.en;
                    const active = activePin === i;
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          onMouseEnter={() => !zoomed && setActivePin(i)}
                          onClick={() => {
                            setZoomed(z => !(z && activePin === i));
                            setActivePin(i);
                          }}
                          className={`w-full text-left flex gap-3 p-2.5 rounded-xl transition-colors ${
                            active ? 'bg-amber-50 dark:bg-amber-950/30' : 'hover:bg-gray-50 dark:hover:bg-gray-800/60'
                          }`}
                        >
                          <span className={`shrink-0 h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-black text-white ${active ? 'bg-amber-500' : 'bg-indigo-600'}`}>
                            {i + 1}
                          </span>
                          <span>
                            <span className="block text-sm font-bold text-gray-900 dark:text-white">{t.title}</span>
                            <span className="block text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{t.text}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* footer: navigation */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-0"
          >
            <ArrowLeft className="h-4 w-4" /> {vi ? 'Trước' : 'Back'}
          </button>
          <div className="hidden sm:flex gap-1.5">
            {TOUR_STEPS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={text(s).title}
                className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-indigo-600' : 'w-2 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400'}`}
              />
            ))}
          </div>
          <button
            ref={nextRef}
            type="button"
            onClick={() => (last ? onFinish() : go(index + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20"
          >
            {last ? (vi ? 'Vào trang chủ' : 'Go to dashboard') : index === 0 ? (vi ? 'Bắt đầu xem' : 'Show me') : (vi ? 'Tiếp' : 'Next')}
            {!last && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
