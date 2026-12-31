import React, { useEffect, useRef } from 'react';
import { AlertCircle, Clock, FileText, Loader2, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { CHAT_ATTACHMENT_MAX_FILES, CHAT_ATTACHMENT_TYPES } from '../../api/aiAdvisorApi';
import MarkdownMessage from '../MarkdownMessage';
import type { AdvisorChat } from '../../hooks/useAdvisorChat';

interface Props {
  chat: AdvisorChat;
  /** Starter questions shown while the thread is empty. */
  suggestions: string[];
  /** Tighter spacing for the owl panel. */
  compact?: boolean;
  thinkingLabel?: string;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * Message list + input bar (with image/PDF attachments) of an advisor conversation.
 */
export const ChatThread: React.FC<Props> = ({ chat, suggestions, compact = false, thinkingLabel, placeholder, autoFocus = false }) => {
  const { language } = useLanguage();
  const vi = language === 'vi';
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Scroll the thread only: scrollIntoView would also drag the whole page down to the chat
    const list = endRef.current?.parentElement;
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [chat.messages, chat.sending]);

  useEffect(() => {
    if (autoFocus) textInputRef.current?.focus();
  }, [autoFocus]);

  const busy = chat.sending || chat.loadingMessages || chat.starting;
  const pad = compact ? 'p-3' : 'p-4';

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-gray-900">
      <div className={`flex-1 min-h-0 overflow-y-auto ${pad} space-y-3`}>
        {chat.error && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 dark:bg-red-950/10 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span>{chat.error}</span>
          </div>
        )}

        {chat.loadingMessages ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
          </div>
        ) : chat.messages.length === 0 && !chat.sending ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-2 text-gray-400 space-y-2">
            <Sparkles className="h-7 w-7 text-yellow-500" />
            <p className="text-xs italic max-w-[240px] leading-relaxed">
              {vi
                ? 'Hỏi về điểm số, lộ trình học, môn cần tập trung hoặc cách cải thiện GPA. Có thể gửi kèm ảnh bảng điểm.'
                : 'Ask about grades, study plans, weak courses or improving your GPA. You can attach a transcript photo.'}
            </p>
            <div className="flex flex-col gap-1.5 pt-1 w-full max-w-xs">
              {suggestions.map(s => (
                <button
                  key={s}
                  type="button"
                  disabled={busy}
                  onClick={() => chat.send(s)}
                  className="text-xs text-left px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-brand-400 transition-colors disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {chat.messages.map((m, i) => {
              const isUser = m.role === 'user';
              return (
                <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[90%] rounded-2xl ${compact ? 'p-3' : 'p-3.5'} text-left border ${
                      isUser
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-600/5'
                        : 'bg-gray-50 text-gray-800 border-gray-100 dark:bg-gray-950/50 dark:text-gray-200 dark:border-gray-800/80 shadow-sm'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm font-semibold whitespace-pre-wrap leading-relaxed">{m.content}</p>
                    ) : (
                      <MarkdownMessage content={m.content} />
                    )}
                    <span className={`text-[8px] mt-1.5 block select-none ${isUser ? 'text-white/60 text-right' : 'text-gray-400 text-left'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              );
            })}
            {chat.sending && (
              <div className="flex justify-start">
                <div className="bg-gray-50 border border-gray-100 dark:bg-gray-950/50 dark:border-gray-800/80 rounded-2xl p-3.5 flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
                  <span className="text-xs text-gray-500 italic select-none">
                    {thinkingLabel ?? (vi ? 'Cố vấn đang suy nghĩ...' : 'Advisor is analyzing...')}
                  </span>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={endRef} />
      </div>

      <div className={`${compact ? 'p-2.5' : 'p-3'} border-t border-gray-100 dark:border-gray-800`}>
        {chat.attachedFiles.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {chat.attachedFiles.map((f, i) => (
              <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 max-w-[14rem] pl-2 pr-1 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs">
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate" title={f.name}>{f.name}</span>
                <button
                  type="button"
                  onClick={() => chat.removeFile(i)}
                  className="p-0.5 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                  aria-label={vi ? `Bỏ ${f.name}` : `Remove ${f.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <form
          onSubmit={e => { e.preventDefault(); chat.send(); }}
          className="flex gap-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={CHAT_ATTACHMENT_TYPES.join(',')}
            className="hidden"
            onChange={e => {
              chat.addFiles(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy || chat.attachedFiles.length >= CHAT_ATTACHMENT_MAX_FILES}
            className="p-2.5 rounded-2xl border border-gray-200 dark:border-gray-800 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 disabled:opacity-50 flex items-center justify-center transition-colors"
            title={vi ? 'Đính kèm ảnh hoặc PDF (tối đa 3 tệp, 5 MB/tệp)' : 'Attach images or PDF (up to 3 files, 5 MB each)'}
            aria-label={vi ? 'Đính kèm tệp' : 'Attach files'}
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input
            ref={textInputRef}
            type="text"
            disabled={chat.sending || chat.loadingMessages}
            value={chat.inputText}
            onPaste={chat.handlePaste}
            onChange={e => chat.setInputText(e.target.value)}
            placeholder={placeholder ?? (vi ? 'Nhập câu hỏi ở đây...' : 'Ask advisor here...')}
            className="flex-1 min-w-0 bg-gray-50 border border-gray-200 dark:bg-gray-950 dark:border-gray-800 px-4 py-2.5 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={(!chat.inputText.trim() && chat.attachedFiles.length === 0) || busy}
            className="p-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 shadow-md shadow-indigo-600/10 flex items-center justify-center transition-colors"
            aria-label={vi ? 'Gửi' : 'Send'}
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        <div className="flex justify-between items-center text-[9px] text-gray-400 mt-2 px-1 select-none font-medium">
          <span className="flex items-center gap-0.5">
            <Clock className="h-3 w-3" />
            {vi ? 'Giới hạn: 20 tin nhắn/giờ' : 'Limit: 20 msgs/hour'}
          </span>
          <span>{vi ? 'Ảnh/PDF: tối đa 3 tệp · Ctrl+V để dán' : 'Images/PDF: up to 3 · Ctrl+V to paste'}</span>
        </div>
      </div>
    </div>
  );
};
