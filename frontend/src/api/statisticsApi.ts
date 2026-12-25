import axiosInstance from './axiosInstance';

export interface GpaTrendDto {
  semesterId: string;
  semesterName: string;
  yearName: string;
  gpa10: number | null;
  gpa4: number | null;
  cumulativeGpa10: number | null;
  cumulativeGpa4: number | null;
}

export interface GradeDistributionDto {
  aplus: number;
  a: number;
  bplus: number;
  b: number;
  cplus: number;
  c: number;
  dplus: number;
  d: number;
  f: number;
}

export interface CreditProgressDto {
  completedCredits: number;
  failedCredits: number;
  inProgressCredits: number;
  totalRequiredCredits: number;
  remainingCredits: number;
  /** Credits passed in the whole program (completedCredits only covers the selected year when one is chosen). */
  cumulativeCompletedCredits: number;
}

export interface StrengthWeaknessCourseDto {
  courseCode: string;
  courseName: string;
  score: number;
  letterGrade: string;
}

export interface StrengthsWeaknessesDto {
  strongestCourses: StrengthWeaknessCourseDto[];
  weakestCourses: StrengthWeaknessCourseDto[];
}

/** Omit academicYearId (or pass undefined) for the whole program. */
const scopeParams = (academicYearId?: string) => (academicYearId ? { params: { academicYearId } } : undefined);

export const statisticsApi = {
  getGpaTrend: async (academicYearId?: string) => {
    const response = await axiosInstance.get('/v1/statistics/gpa-trend', scopeParams(academicYearId));
    return response.data;
  },

  getGradeDistribution: async (academicYearId?: string) => {
    const response = await axiosInstance.get('/v1/statistics/grade-distribution', scopeParams(academicYearId));
    return response.data;
  },

  getCreditProgress: async (academicYearId?: string) => {
    const response = await axiosInstance.get('/v1/statistics/credit-progress', scopeParams(academicYearId));
    return response.data;
  },

  getStrengthsWeaknesses: async (academicYearId?: string) => {
    const response = await axiosInstance.get('/v1/statistics/strengths-weaknesses', scopeParams(academicYearId));
    return response.data;
  }
};
