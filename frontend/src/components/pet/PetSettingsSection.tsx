import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePet } from '../../contexts/PetContext';
import { OwlSvg } from './OwlSvg';
import { getPetMeta, PET_CATALOG, PET_SPECIES_LIST } from './petCatalog';
import { restPose } from './owlEngine';

const POSE = { ...restPose(), eyes: 'happy' as const };

const Toggle: React.FC<{ label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }> = ({ label, hint, checked, onChange }) => (
  <label className="flex items-start justify-between gap-4 cursor-pointer">
    <span>
      <span className="block text-sm font-medium text-gray-900 dark:text-white">{label}</span>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{hint}</span>
    </span>
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-1 h-4 w-4 accent-indigo-600 shrink-0" />
  </label>
);

/** Settings card for the study companion (also the place to bring it back after hiding it). */
export const PetSettingsSection: React.FC = () => {
  const pet = usePet();
  const { language } = useLanguage();
  const vi = language === 'vi';
  const [name, setName] = useState(pet?.settings.name ?? '');

  useEffect(() => {
    if (pet) setName(pet.settings.name);
  }, [pet?.settings.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pet) return null;
  const { settings, updateSettings, emit } = pet;
  const currentMeta = getPetMeta(settings.species);

  return (
    <section id="pet-section" className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <OwlSvg pose={POSE} width={44} species={settings.species} />
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {vi ? 'Thú cưng đồng hành' : 'Study companion'}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {vi
                ? 'Người bạn nhỏ ở góc màn hình: bấm để hỏi, kéo thả để đổi chỗ.'
                : 'Your companion in the corner: tap to ask, drag to move it.'}
            </p>
          </div>
        </div>
        {settings.enabled && (
          <button
            type="button"
            onClick={() => emit({ type: 'react', reaction: 'special' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {vi ? `Biểu diễn: ${currentMeta.specialLabelVi}` : `Perform: ${currentMeta.specialLabelEn}`}
          </button>
        )}
      </div>
      <div className="p-6 space-y-5">
        <div>
          <span className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
            {vi ? 'Chọn thú cưng (6 loài)' : 'Choose companion (6 species)'}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {PET_SPECIES_LIST.map(sp => {
              const item = PET_CATALOG[sp];
              const active = settings.species === sp;
              return (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    updateSettings({ species: sp });
                    emit({ type: 'react', reaction: 'special' });
                  }}
                  className={`flex flex-col items-center p-2.5 rounded-xl border text-center transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20'
                      : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 bg-gray-50/40 dark:bg-gray-950/20'
                  }`}
                >
                  <OwlSvg pose={POSE} width={52} species={sp} />
                  <span className="mt-1.5 text-xs font-bold text-gray-900 dark:text-white">
                    {item.emoji} {vi ? item.defaultNameVi : item.defaultNameEn}
                  </span>
                  <span className="mt-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-400 line-clamp-1">
                    {vi ? item.specialLabelVi : item.specialLabelEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Toggle
          label={vi ? 'Hiện thú cưng' : 'Show companion'}
          hint={vi ? 'Hiện trên mọi trang của sinh viên.' : 'Shown on every student page.'}
          checked={settings.enabled}
          onChange={v => updateSettings({ enabled: v })}
        />
        <label className="block">
          <span className="block text-sm font-medium text-gray-900 dark:text-white mb-1">{vi ? 'Tên' : 'Name'}</span>
          <input
            value={name}
            maxLength={30}
            onChange={e => setName(e.target.value)}
            onBlur={() => updateSettings({ name })}
            className="w-full max-w-xs px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent text-sm text-gray-900 dark:text-white"
          />
        </label>
        <Toggle
          label={vi ? 'Âm thanh' : 'Sounds'}
          hint={vi ? 'Tiếng kêu đặc trưng khi bấm vào thú cưng, khi vui hoặc khi tiếp đất.' : 'Signature sounds when tapped, happy or landing.'}
          checked={settings.sound}
          onChange={v => updateSettings({ sound: v })}
        />
        <Toggle
          label={vi ? 'Chủ động nhắc' : 'Speak up on its own'}
          hint={vi ? 'Lời chào mỗi ngày, phản ứng khi bạn nhập điểm, nhắc đi ngủ khi khuya.' : 'Daily greeting, reactions to new scores, late-night reminder.'}
          checked={settings.proactive}
          onChange={v => updateSettings({ proactive: v })}
        />
      </div>
    </section>
  );
};
