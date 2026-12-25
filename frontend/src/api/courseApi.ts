import axiosInstance from './axiosInstance';
import { ScoreDto } from './scoreApi';

/** Component weights in percent; they add up to 100. */
export interface ScoreWeights {
  attendanceWeight: number;
  continuousWeight: number;
  finalWeight: number;
}

export const DEFAULT_WEIGHTS: ScoreWeights = { attendanceWeight: 10, continuousWeight: 30, finalWeight: 60 };

/** Common Vietnamese university weightings (Attendance / Continuous / Final). */
export const WEIGHT_PRESETS: ScoreWeights[] = [
  DEFAULT_WEIGHTS,
  { attendanceWeight: 10, continuousWeight: 40, finalWeight: 50 },
  { attendanceWeight: 20, continuousWeight: 30, finalWeight: 50 },
  { attendanceWeight: 0, continuousWeight: 30, finalWeight: 70 },
  { attendanceWeight: 0, continuousWeight: 40, finalWeight: 60 },
  { attendanceWeight: 0, continuousWeight: 50, finalWeight: 50 },
  { attendanceWeight: 0, continuousWeight: 0, finalWeight: 100 },
];

export const formatWeights = (w: ScoreWeights) => `${w.attendanceWeight}/${w.continuousWeight}/${w.finalWeight}`;

export const isDefaultWeights = (w: ScoreWeights) => formatWeights(w) === formatWeights(DEFAULT_WEIGHTS);

export interface CourseDto extends ScoreWeights {
  id: string;
  courseCode: string;
  courseName: string;
  credits: number;
  isRetake: boolean;
  originalCourseId: string | null;
  excludeFromGpa: boolean;
  score?: ScoreDto | null;
}

export interface CreateCourseRequest extends ScoreWeights {
  courseCode: string;
  courseName: string;
  credits: number;
  isRetake: boolean;
  originalCourseId?: string | null;
  excludeFromGpa: boolean;
}

export type UpdateCourseRequest = CreateCourseRequest;

export const courseApi = {
  getCourses: async (semesterId: string) => {
    const response = await axiosInstance.get(`/v1/semesters/${semesterId}/courses`);
    return response.data; // Returns { success: true, data: CourseDto[] }
  },

  createCourse: async (semesterId: string, data: CreateCourseRequest) => {
    const response = await axiosInstance.post(`/v1/semesters/${semesterId}/courses`, data);
    return response.data;
  },

  updateCourse: async (id: string, data: UpdateCourseRequest) => {
    const response = await axiosInstance.put(`/v1/courses/${id}`, data);
    return response.data;
  },

  deleteCourse: async (id: string) => {
    const response = await axiosInstance.delete(`/v1/courses/${id}`);
    return response.data;
  },

  getEligibleOriginalCourses: async (courseCode: string) => {
    const response = await axiosInstance.get(`/v1/courses/eligible-originals`, {
      params: { courseCode }
    });
    return response.data; // Returns { success: true, data: CourseDto[] }
  }
};
