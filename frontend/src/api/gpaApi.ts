import axiosInstance from './axiosInstance';

export interface SemesterGpaDto {
  semesterId: string;
  gpa10: number | null;
  gpa4: number | null;
  totalCredits: number;
  passedCredits: number;
  failedCredits: number;
}

export interface AcademicYearGpaDto {
  academicYearId: string;
  gpa10: number | null;
  gpa4: number | null;
  totalCredits: number;
  passedCredits: number;
  failedCredits: number;
}

export interface CumulativeGpaDto {
  cumulativeGpa10: number | null;
  cumulativeGpa4: number | null;
  totalCreditsCompleted: number;
  totalCreditsRequired: number;
  completionPercentage: number;
}

export interface GpaClassificationDto {
  cumulativeGpa10: number | null;
  classificationEn: string;
  classificationVn: string;
  minimumThresholdGpa10: number;
}

export interface RetakeImpactDto {
  courseId: string;
  courseCode: string;
  courseName: string;
  credits: number;
  currentScore: number;
  currentLetterGrade: string | null;
  isFailed: boolean;
  newGpa10: number;
  gpa10Gain: number;
  newGpa4: number;
  gpa4Gain: number;
}

export interface RetakeSuggestionsDto {
  currentGpa10: number | null;
  currentGpa4: number | null;
  targetScore: number;
  targetLetterGrade: string;
  suggestions: RetakeImpactDto[];
}

export const gpaApi = {
  getRetakeSuggestions: async (targetScore: number, limit = 10) => {
    const response = await axiosInstance.get(`/v1/gpa/retake-suggestions`, { params: { targetScore, limit } });
    return response.data; // Returns { success: true, data: RetakeSuggestionsDto }
  },

  getSemesterGpa: async (semesterId: string) => {
    const response = await axiosInstance.get(`/v1/gpa/semester/${semesterId}`);
    return response.data; // Returns { success: true, data: SemesterGpaDto }
  },

  getAcademicYearGpa: async (yearId: string) => {
    const response = await axiosInstance.get(`/v1/gpa/academic-year/${yearId}`);
    return response.data; // Returns { success: true, data: AcademicYearGpaDto }
  },

  getCumulativeGpa: async () => {
    const response = await axiosInstance.get(`/v1/gpa/cumulative`);
    return response.data; // Returns { success: true, data: CumulativeGpaDto }
  },

  getGpaClassification: async () => {
    const response = await axiosInstance.get(`/v1/gpa/classification`);
    return response.data; // Returns { success: true, data: GpaClassificationDto }
  }
};
