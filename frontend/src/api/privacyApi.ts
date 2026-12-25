import axiosInstance from './axiosInstance';

export type ConsentType = 'privacy-policy' | 'ai-processing';

export interface ConsentStatus {
  type: ConsentType;
  granted: boolean;
  grantedVersion: string | null;
  currentVersion: string;
  decidedAt: string | null;
}

/** Saves a Blob response as a file in the browser. */
const saveBlob = (blob: Blob, fileName: string) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.URL.revokeObjectURL(url);
};

/** True when an API error means the user still has to give the given consent (HTTP 403, errors.consent). */
export const isConsentRequiredError = (error: any, type?: ConsentType): boolean => {
  const consent = error?.response?.status === 403 ? error.response.data?.errors?.consent : undefined;
  return Array.isArray(consent) && (type === undefined || consent.includes(type));
};

export const privacyApi = {
  getConsents: async (): Promise<ConsentStatus[]> => {
    const response = await axiosInstance.get('/v1/privacy/consents');
    return response.data.data;
  },

  updateConsent: async (type: ConsentType, granted: boolean): Promise<ConsentStatus[]> => {
    const response = await axiosInstance.post('/v1/privacy/consents', { type, granted });
    return response.data.data;
  },

  exportPersonalData: async () => {
    const response = await axiosInstance.get('/v1/privacy/data-export', { responseType: 'blob' });
    saveBlob(response.data, `DuLieuCaNhan_${new Date().toISOString().slice(0, 10)}.json`);
  },

  deleteAcademicHistory: async () => {
    const response = await axiosInstance.delete('/v1/privacy/academic-history');
    return response.data;
  },

  deleteAccount: async () => {
    const response = await axiosInstance.delete('/v1/privacy/account');
    return response.data;
  },
};

export const exportApi = {
  downloadPdf: async () => {
    const response = await axiosInstance.get('/v1/export/pdf', { responseType: 'blob' });
    saveBlob(response.data, 'GPA_Report.pdf');
  },

  downloadExcel: async () => {
    const response = await axiosInstance.get('/v1/export/excel', { responseType: 'blob' });
    saveBlob(response.data, 'GPA_Report.xlsx');
  },
};
