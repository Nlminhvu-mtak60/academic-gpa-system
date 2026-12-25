import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useConsent } from '../contexts/ConsentContext';
import {
  aiAdvisorApi,
  AdvisorMood,
  ConversationDto,
  ConversationMessageDto,
  CHAT_ATTACHMENT_MAX_BYTES,
  CHAT_ATTACHMENT_MAX_FILES,
  CHAT_ATTACHMENT_TYPES,
} from '../api/aiAdvisorApi';

interface Options {
  /** Load conversations only once this becomes true (the owl panel loads on first open). */
  enabled?: boolean;
  /** Name of the owl companion, used as the advisor persona. */
  assistantName?: string;
  /** Called with the advisor's mood when a reply arrives. */
  onReply?: (mood: AdvisorMood) => void;
}

/**
 * Conversation list, message thread, attachments and sending for the AI advisor.
 * Shared by the AI Advisor page and the owl companion panel.
 */
export function useAdvisorChat({ enabled = true, assistantName, onReply }: Options = {}) {
  const { t, language } = useLanguage();
  const { requireAiConsent } = useConsent();
  const vi = language === 'vi';

  const [conversations, setConversations] = useState<ConversationDto[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDto | null>(null);
  const [messages, setMessages] = useState<ConversationMessageDto[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);

  const loadedRef = useRef(false);
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;

  const loadConversations = useCallback(async () => {
    try {
      setLoadingConversations(true);
      const res = await aiAdvisorApi.getConversations(1, 50);
      if (res.success) {
        const list = res.data || [];
        setConversations(list);
        setActiveConversation(prev => prev ?? list[0] ?? null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    if (enabled && !loadedRef.current) {
      loadedRef.current = true;
      loadConversations();
    }
  }, [enabled, loadConversations]);

  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setError(null);
    aiAdvisorApi.getMessages(activeConversation.id)
      .then(res => { if (!cancelled && res.success) setMessages(res.data || []); })
      .catch(err => {
        console.error(err);
        if (!cancelled) setError(t('aiAdvisor.errLoadMessages') || 'Failed to load chat history.');
      })
      .finally(() => { if (!cancelled) setLoadingMessages(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversation?.id]);

  const startConversation = useCallback(async (): Promise<ConversationDto | null> => {
    if (conversations.length >= 50) {
      setError(t('aiAdvisor.threadLimitExceeded') || 'Maximum limit of 50 conversations reached.');
      return null;
    }
    try {
      setStarting(true);
      setError(null);
      const title = vi
        ? `Tư vấn ngày ${new Date().toLocaleDateString('vi-VN')}`
        : `Advisor Session - ${new Date().toLocaleDateString('en-US')}`;
      const res = await aiAdvisorApi.startConversation(title);
      if (res.success) {
        setConversations(prev => [res.data, ...prev]);
        setActiveConversation(res.data);
        setMessages([]);
        return res.data;
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || t('aiAdvisor.errStartThread') || 'Failed to start conversation.');
    } finally {
      setStarting(false);
    }
    return null;
  }, [conversations.length, t, vi]);

  const deleteConversation = useCallback(async (id: string) => {
    try {
      setDeletingId(id);
      await aiAdvisorApi.deleteConversation(id);
      setConversations(prev => {
        const remaining = prev.filter(c => c.id !== id);
        setActiveConversation(active => (active?.id === id ? remaining[0] ?? null : active));
        return remaining;
      });
    } catch (err) {
      console.error(err);
      setError(t('aiAdvisor.errDeleteThread') || 'Failed to delete conversation.');
    } finally {
      setDeletingId(null);
    }
  }, [t]);

  const addFiles = useCallback((incoming: File[]) => {
    const accepted: File[] = [];
    for (const file of incoming) {
      if (!CHAT_ATTACHMENT_TYPES.includes(file.type)) {
        setError(vi ? `"${file.name}": chỉ hỗ trợ ảnh PNG, JPG, WebP hoặc PDF.` : `"${file.name}": only PNG, JPG, WebP images or PDF are supported.`);
        continue;
      }
      if (file.size > CHAT_ATTACHMENT_MAX_BYTES) {
        setError(vi ? `"${file.name}" lớn hơn 5 MB.` : `"${file.name}" is larger than 5 MB.`);
        continue;
      }
      accepted.push(file);
    }
    setAttachedFiles(prev => {
      const next = [...prev, ...accepted];
      if (next.length > CHAT_ATTACHMENT_MAX_FILES) {
        setError(vi ? `Chỉ đính kèm tối đa ${CHAT_ATTACHMENT_MAX_FILES} tệp mỗi tin nhắn.` : `At most ${CHAT_ATTACHMENT_MAX_FILES} files per message.`);
      }
      return next.slice(0, CHAT_ATTACHMENT_MAX_FILES);
    });
  }, [vi]);

  const removeFile = useCallback((index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  /** Pasting a screenshot (Ctrl+V) attaches it. */
  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLElement>) => {
    const pasted = Array.from(e.clipboardData.files);
    if (pasted.length > 0) {
      e.preventDefault();
      addFiles(pasted);
    }
  }, [addFiles]);

  /** Sends `text` (or the input box) with the attached files; starts a conversation when none is open. */
  const send = useCallback(async (text?: string) => {
    const messageText = (text ?? inputText).trim();
    const files = attachedFiles;
    if ((!messageText && files.length === 0) || sending) return;

    // Messages go to Google Gemini: make sure the user has agreed to AI processing first
    if (!(await requireAiConsent())) return;

    const conversation = activeConversation ?? await startConversation();
    if (!conversation) return;

    const isFirstMessage = activeConversation === null || messages.length === 0;
    setInputText('');
    setAttachedFiles([]);
    setError(null);

    // Same text the backend stores: the message plus the names of the attached files
    const fileNote = files.length > 0 ? `📎 ${files.map(f => f.name).join(', ')}` : '';
    const displayText = [messageText, fileNote].filter(Boolean).join('\n\n');
    setMessages(prev => [...prev, { role: 'user', content: displayText, createdAt: new Date().toISOString() }]);
    setSending(true);

    try {
      const res = await aiAdvisorApi.sendMessage(conversation.id, messageText, files, assistantName);
      if (res.success) {
        const mood = res.data.mood ?? 'neutral';
        setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply, createdAt: res.data.createdAt, mood }]);
        onReplyRef.current?.(mood);
      }
    } catch (err: any) {
      console.error(err);
      // The backend keeps the user message even when the advisor fails, so it stays in the thread
      const data = err.response?.data;
      const apiError = data?.errors?.error?.[0] || data?.message;
      setError(
        err.response?.status === 429
          ? (vi ? 'Bạn đã gửi tối đa 20 tin nhắn trong 1 giờ. Vui lòng thử lại sau.' : 'You have reached the limit of 20 messages per hour. Please try again later.')
          : apiError || t('aiAdvisor.errSendMessage') || 'Failed to send message.'
      );
      onReplyRef.current?.('concerned');
    } finally {
      if (isFirstMessage) {
        // The backend renames a new conversation after its first question
        const firstLine = displayText.split('\n')[0].trim();
        const title = firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine;
        setConversations(prev => prev.map(c => (c.id === conversation.id ? { ...c, title } : c)));
        setActiveConversation(prev => (prev && prev.id === conversation.id ? { ...prev, title } : prev));
      }
      setSending(false);
    }
  }, [inputText, attachedFiles, sending, requireAiConsent, activeConversation, startConversation, messages.length, assistantName, t, vi]);

  return {
    conversations,
    activeConversation,
    setActiveConversation,
    messages,
    loadingConversations,
    loadingMessages,
    sending,
    starting,
    deletingId,
    error,
    setError,
    inputText,
    setInputText,
    attachedFiles,
    addFiles,
    removeFile,
    handlePaste,
    startConversation,
    deleteConversation,
    send,
  };
}

export type AdvisorChat = ReturnType<typeof useAdvisorChat>;
