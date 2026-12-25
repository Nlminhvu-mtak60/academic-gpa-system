import axiosInstance from './axiosInstance';

export interface ConversationDto {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

/** Emotion the advisor attaches to a reply; drives the owl companion's animation. */
export type AdvisorMood = 'happy' | 'proud' | 'concerned' | 'encouraging' | 'thinking' | 'neutral';

export interface ConversationMessageDto {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  mood?: AdvisorMood | null;
}

export interface PaginationDto {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface ConversationListResponse {
  success: boolean;
  data: ConversationDto[];
  pagination: PaginationDto;
}

export interface SendMessageResponse {
  success: boolean;
  data: {
    reply: string;
    createdAt: string;
    mood?: AdvisorMood | null;
  };
}

/** Attachment limits, mirrored from the backend (ChatAttachmentRules). */
export const CHAT_ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
export const CHAT_ATTACHMENT_MAX_FILES = 3;
export const CHAT_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

export const aiAdvisorApi = {
  getConversations: async (page = 1, pageSize = 20): Promise<ConversationListResponse> => {
    const response = await axiosInstance.get('/v1/ai/conversations', {
      params: { page, pageSize },
    });
    return response.data;
  },

  startConversation: async (title: string): Promise<{ success: boolean; data: ConversationDto }> => {
    const response = await axiosInstance.post('/v1/ai/conversations', { title });
    return response.data;
  },

  deleteConversation: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/v1/ai/conversations/${id}`);
  },

  getMessages: async (id: string): Promise<{ success: boolean; data: ConversationMessageDto[] }> => {
    const response = await axiosInstance.get(`/v1/ai/conversations/${id}/messages`);
    return response.data;
  },

  sendMessage: async (id: string, message: string, files: File[] = [], assistantName?: string): Promise<SendMessageResponse> => {
    if (files.length === 0) {
      const response = await axiosInstance.post(`/v1/ai/conversations/${id}/messages`, { message, assistantName });
      return response.data;
    }
    const form = new FormData();
    form.append('message', message);
    if (assistantName) form.append('assistantName', assistantName);
    files.forEach(f => form.append('files', f));
    const response = await axiosInstance.post(`/v1/ai/conversations/${id}/messages/with-attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
};
export default aiAdvisorApi;
