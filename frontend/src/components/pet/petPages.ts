import type { Prop } from './owlEngine';

export interface PetPageInfo {
  /** Item the owl holds on this page. */
  prop: Prop;
  suggestions: string[];
}

const VI: { match: RegExp; info: PetPageInfo }[] = [
  {
    match: /^\/semesters\/[^/]+\/courses/,
    info: { prop: 'book', suggestions: ['Môn nào trong kỳ này mình cần chú ý nhất?', 'Môn đang học cần thi bao nhiêu để được B+?', 'Mẹo học hiệu quả cho các môn trong kỳ này?'] },
  },
  {
    match: /^\/academic-years/,
    info: { prop: 'book', suggestions: ['So sánh kết quả các học kỳ của mình', 'Kỳ nào mình học tốt nhất, vì sao?', 'Năm học tới mình nên đăng ký bao nhiêu tín chỉ?'] },
  },
  {
    match: /^\/statistics/,
    info: { prop: 'magnifier', suggestions: ['Giải thích xu hướng GPA của mình', 'Điểm mạnh và điểm yếu của mình là gì?', 'Mình đang tiến bộ hay đi xuống?'] },
  },
  {
    match: /^\/gpa/,
    info: { prop: 'magnifier', suggestions: ['GPA của mình được tính thế nào?', 'Mình đang xếp loại gì, còn cách loại Giỏi bao xa?'] },
  },
  {
    match: /^\/goal-planner/,
    info: { prop: 'flag', suggestions: ['Mục tiêu GPA 8.0 có khả thi không?', 'Nên học cải thiện môn nào trước?', 'Lập kế hoạch cho các kỳ còn lại giúp mình'] },
  },
];

const EN: { match: RegExp; info: PetPageInfo }[] = [
  {
    match: /^\/semesters\/[^/]+\/courses/,
    info: { prop: 'book', suggestions: ['Which course this semester needs the most attention?', 'What final exam score do I need for a B+?', 'Study tips for this semester\'s courses?'] },
  },
  {
    match: /^\/academic-years/,
    info: { prop: 'book', suggestions: ['Compare my semesters', 'Which semester was my best, and why?'] },
  },
  {
    match: /^\/statistics/,
    info: { prop: 'magnifier', suggestions: ['Explain my GPA trend', 'What are my strengths and weaknesses?'] },
  },
  {
    match: /^\/gpa/,
    info: { prop: 'magnifier', suggestions: ['How is my GPA calculated?', 'How far am I from a Very Good classification?'] },
  },
  {
    match: /^\/goal-planner/,
    info: { prop: 'flag', suggestions: ['Is a GPA target of 8.0 achievable?', 'Which course should I retake first?'] },
  },
];

const DEFAULT_VI: PetPageInfo = {
  prop: 'none',
  suggestions: ['Tình hình học tập của mình thế nào?', 'Mình nên tập trung cải thiện môn nào?', 'Mình muốn tốt nghiệp loại Giỏi thì cần đạt bao nhiêu?'],
};
const DEFAULT_EN: PetPageInfo = {
  prop: 'none',
  suggestions: ['How am I doing overall?', 'Which course should I focus on?', 'What do I need to graduate with Very Good?'],
};

export function petPageInfo(pathname: string, language: string): PetPageInfo {
  const vi = language === 'vi';
  const found = (vi ? VI : EN).find(p => p.match.test(pathname));
  return found?.info ?? (vi ? DEFAULT_VI : DEFAULT_EN);
}
