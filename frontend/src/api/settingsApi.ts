import axiosInstance from './axiosInstance';

export interface UserSettingsDto {
  preferredLanguage: string;
  preferredTheme: string;
  receiveSystem: boolean;
  receiveAcademic: boolean;
  receiveGoal: boolean;
  receiveGpaMilestone: boolean;
}

export interface UpdateUserEmailRequest {
  newEmail: string;
}

export const settingsApi = {
  /** Marks the first-login tour as done (finished or skipped) for this account. */
  completeOnboarding: async () => {
    const response = await axiosInstance.post('/v1/settings/onboarding/complete');
    return response.data;
  },

  getSettings: async () => {
    const response = await axiosInstance.get('/v1/settings');
    return response.data;
  },

  updateSettings: async (data: UserSettingsDto) => {
    const response = await axiosInstance.put('/v1/settings', data);
    return response.data;
  },

  updateEmail: async (newEmail: string) => {
    const response = await axiosInstance.put('/v1/settings/email', { newEmail });
    return response.data;
  }
};
