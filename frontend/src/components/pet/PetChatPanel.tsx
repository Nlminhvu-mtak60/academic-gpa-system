import React, { useEffect, useState } from 'react';
import { Plus, Settings2, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { PetSettings } from '../../contexts/PetContext';
import type { AdvisorChat } from '../../hooks/useAdvisorChat';
import { ChatThread } from '../chat/ChatThread';
import { OwlSvg } from './OwlSvg';
import { getPetMeta, PET_CATALOG, PET_SPECIES_LIST } from './petCatalog';
import { restPose } from './owlEngine';

interface Props {
  chat: AdvisorChat;
  settings: PetSettings;
  updateSettings: (patch: Partial<PetSettings>) => void;
  onSpecial?: () => void;
  suggestions: string[];
  style: React.CSSProperties;
  mobile: boolean;
  onClose: () => void;
}

const HEADER_POSE = restPose();

/**
 * Chat window that opens from the pet companion: conversation picker, thread, and the pet's own settings.
 */
const PetChatPanel: React.FC<Props> = ({ chat, settings, updateSettings, onSpecial, suggestions, style, mobile, onClose }) => {
  const { language } = useLanguage();
  const vi = language === 'vi';
  const [showSettings, setShowSettings] = useState(false);
  const [nameDraft, setNameDraft] = useState(settings.name);
  const meta = getPetMeta(settings.species);

  useEffect(() => {
    setNameDraft(settings.name);
  }, [settings.name]);

  return (
    <div
      data-pet-panel
      role="dialog"
      aria-label={vi ? `Trò chuyện với ${settings.name}` : `Chat with ${settings.name}`}
      style={style}
      className={`fixed z-[60] flex flex-col overflow-hidden bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl ${
        mobile ? 'rounded-t-3xl' : 'rounded-3xl'
      }`}
    >
      <div className={`flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-gradient-to-r ${meta.accentClass} dark:from-gray-900 dark:to-gray-900`}>
        <div className="shrink-0 -my-1">
          <OwlSvg pose={HEADER_POSE} width={34} species={settings.species} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-gray-900 dark:text-white truncate">{settings.name}</p>
          <select
            value={chat.activeConversation?.id ?? ''}
            onChange={e => chat.setActiveConversation(chat.conversations.find(c => c.id === e.target.value) ?? null)}
            className="w-full max-w-[220px] bg-transparent text-[11px] text-gray-500 dark:text-gray-400 focus:outline-none truncate"
            aria-label={vi ? 'Chọn cuộc trò chuyện' : 'Choose conversation'}
          >
            {!chat.activeConversation && <option value="">{vi ? 'Cuộc trò chuyện mới' : 'New conversation'}</option>}
            {chat.conversations.map(c => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
        {onSpecial && (
          <button
            type="button"
            onClick={onSpecial}
            className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-white/70 dark:hover:bg-gray-800"
            title={vi ? `Biểu diễn: ${meta.specialLabelVi}` : `Perform: ${meta.specialLabelEn}`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => chat.startConversation()}
          disabled={chat.starting || chat.sending}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-white/70 dark:hover:bg-gray-800 disabled:opacity-50"
          title={vi ? 'Cuộc trò chuyện mới' : 'New conversation'}
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowSettings(v => !v)}
          className={`p-1.5 rounded-lg text-gray-500 hover:bg-white/70 dark:hover:bg-gray-800 ${showSettings ? 'bg-white/70 dark:bg-gray-800' : ''}`}
          title={vi ? 'Cài đặt' : 'Settings'}
          aria-expanded={showSettings}
        >
          <Settings2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-gray-500 hover:bg-white/70 dark:hover:bg-gray-800"
          aria-label={vi ? 'Đóng' : 'Close'}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {showSettings && (
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 space-y-2.5 text-sm bg-gray-50/60 dark:bg-gray-950/30">
          <div>
            <span className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
              {vi ? 'Chọn thú cưng đồng hành' : 'Choose companion'}
            </span>
            <div className="grid grid-cols-6 gap-1.5">
              {PET_SPECIES_LIST.map(sp => {
                const item = PET_CATALOG[sp];
                const active = settings.species === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => updateSettings({ species: sp })}
                    className={`flex flex-col items-center p-1 rounded-xl border text-[10px] font-bold transition-all ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 shadow-sm'
                        : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                    }`}
                    title={vi ? `${item.defaultNameVi} — ${item.specialLabelVi}` : `${item.defaultNameEn} — ${item.specialLabelEn}`}
                  >
                    <OwlSvg pose={HEADER_POSE} width={28} species={sp} />
                    <span className="truncate max-w-full mt-0.5">{item.emoji}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-2">
            <span className="text-gray-600 dark:text-gray-300 shrink-0">{vi ? 'Tên' : 'Name'}</span>
            <input
              value={nameDraft}
              maxLength={30}
              onChange={e => setNameDraft(e.target.value)}
              onBlur={() => updateSettings({ name: nameDraft })}
              onKeyDown={e => { if (e.key === 'Enter') updateSettings({ name: nameDraft }); }}
              className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-sm"
            />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-gray-600 dark:text-gray-300">{vi ? 'Âm thanh' : 'Sounds'}</span>
            <input type="checkbox" checked={settings.sound} onChange={e => updateSettings({ sound: e.target.checked })} className="h-4 w-4 accent-indigo-600" />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-gray-600 dark:text-gray-300">{vi ? 'Chủ động nhắc (lời chào, phản ứng khi nhập điểm)' : 'Speak up on its own'}</span>
            <input type="checkbox" checked={settings.proactive} onChange={e => updateSettings({ proactive: e.target.checked })} className="h-4 w-4 accent-indigo-600" />
          </label>
          <button
            type="button"
            onClick={() => { updateSettings({ enabled: false }); onClose(); }}
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            {vi ? 'Ẩn thú cưng (bật lại trong Cài đặt)' : 'Hide companion (turn back on in Settings)'}
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0">
        <ChatThread
          chat={chat}
          suggestions={suggestions}
          compact
          autoFocus={!mobile}
          thinkingLabel={vi ? `${settings.name} đang suy nghĩ...` : `${settings.name} is thinking...`}
          placeholder={vi ? `Hỏi ${settings.name}...` : `Ask ${settings.name}...`}
        />
      </div>
    </div>
  );
};

export default PetChatPanel;
