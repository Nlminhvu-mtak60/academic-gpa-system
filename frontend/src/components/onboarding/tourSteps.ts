/**
 * Content of the first-login tour. Images are real screenshots of the app taken with a demo account
 * (public/onboarding/*.webp, 1280×800); pin positions are % of the image, measured on those screenshots.
 * Retake the screenshots when these screens change noticeably.
 */

export interface TourPin {
  x: number;
  y: number;
  vi: { title: string; text: string };
  en: { title: string; text: string };
}

export interface TourStep {
  id: string;
  image?: string;
  vi: { title: string; body: string };
  en: { title: string; body: string };
  pins: TourPin[];
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    vi: { title: 'Chào mừng bạn đến với Target GPA!', body: '' },
    en: { title: 'Welcome to Target GPA!', body: '' },
    pins: [],
  },
  {
    id: 'dashboard',
    image: '/onboarding/dashboard.webp',
    vi: { title: 'Bảng điều khiển', body: 'Mọi con số quan trọng của bạn trên một màn hình, cập nhật ngay khi bạn nhập điểm.' },
    en: { title: 'Dashboard', body: 'All your key numbers on one screen, updated as soon as you enter scores.' },
    pins: [
      { x: 44.1, y: 42.5, vi: { title: 'Năm học & học kỳ hiện tại', text: 'Học kỳ bạn đang học. Đổi trong trang Năm học.' }, en: { title: 'Current year & semester', text: 'The semester you are in. Change it on the Academic years page.' } },
      { x: 39.1, y: 51.2, vi: { title: 'GPA học kỳ & năm học', text: 'Điểm trung bình hệ 10 và hệ 4 của kỳ và năm đang học.' }, en: { title: 'Semester & year GPA', text: 'Averages on the 10- and 4-point scales for the current term and year.' } },
      { x: 78.1, y: 51.2, vi: { title: 'GPA tích luỹ & xếp loại', text: 'Tính trên toàn khoá, kể cả học kỳ bạn nhập lịch sử. Kèm xếp loại học lực.' }, en: { title: 'Cumulative GPA & classification', text: 'Across the whole program, including imported semesters.' } },
      { x: 97.6, y: 51.2, vi: { title: 'Mục tiêu GPA', text: 'Đặt mục tiêu tốt nghiệp, app tính bạn cần đạt trung bình bao nhiêu ở các tín chỉ còn lại.' }, en: { title: 'GPA goal', text: 'Set a graduation target; the app tells you the average you need on remaining credits.' } },
      { x: 46.9, y: 84.8, vi: { title: 'Tiến độ tín chỉ', text: 'Đã đạt, trượt, đang học so với tổng tín chỉ cần để tốt nghiệp.' }, en: { title: 'Credit progress', text: 'Passed, failed and in-progress credits against what you need to graduate.' } },
      { x: 90.6, y: 87.5, vi: { title: 'Cú Mít', text: 'Trợ lý AI luôn ở góc màn hình. Bấm để hỏi bất cứ lúc nào.' }, en: { title: 'Mit the Owl', text: 'Your AI buddy in the corner. Tap it to ask anything.' } },
    ],
  },
  {
    id: 'years',
    image: '/onboarding/years.webp',
    vi: { title: 'Bước 1: Tạo năm học', body: 'Bắt đầu từ đây. Năm đã học xong có thể nhập nhanh bằng điểm tổng kết, không cần nhập từng môn.' },
    en: { title: 'Step 1: Add your academic years', body: 'Start here. Finished years can be entered as totals instead of course by course.' },
    pins: [
      { x: 95.5, y: 16.9, vi: { title: 'Thêm năm học', text: 'Tạo năm học mới, rồi thêm học kỳ và môn học.' }, en: { title: 'Add a year', text: 'Create a year, then add its semesters and courses.' } },
      { x: 79.8, y: 16.9, vi: { title: 'Nhập năm học lịch sử', text: 'Đã học xong? Chỉ cần nhập số tín chỉ và GPA của năm/kỳ đó.' }, en: { title: 'Import a past year', text: 'Already finished? Just enter its credits and GPA.' } },
      { x: 44.1, y: 43.8, vi: { title: 'Tóm tắt năm học', text: 'Tín chỉ, GPA hệ 10 và hệ 4 của từng năm.' }, en: { title: 'Year summary', text: 'Credits and GPA (10 and 4-point) of each year.' } },
      { x: 44.1, y: 55, vi: { title: 'Quản lý học kỳ', text: 'Vào từng học kỳ để thêm môn và nhập điểm.' }, en: { title: 'Manage semesters', text: 'Open a semester to add courses and scores.' } },
      { x: 36.7, y: 64.5, vi: { title: 'Năm hiện tại', text: 'Bật cho năm bạn đang học để bảng điều khiển và thống kê theo đúng năm đó.' }, en: { title: 'Current year', text: 'Turn on for the year you are in; the dashboard and statistics follow it.' } },
    ],
  },
  {
    id: 'courses',
    image: '/onboarding/courses.webp',
    vi: { title: 'Bước 2: Môn học & điểm', body: 'Nhập điểm thành phần, app tự tính điểm học phần, điểm chữ và GPA theo đúng quy chế.' },
    en: { title: 'Step 2: Courses & scores', body: 'Enter component scores; the app computes the course score, letter grade and GPA.' },
    pins: [
      { x: 79.7, y: 22.5, vi: { title: 'Nhập từ bảng điểm', text: 'Chụp ảnh hoặc tải PDF/Excel bảng điểm, AI đọc giúp và điền sẵn các môn.' }, en: { title: 'Import a transcript', text: 'Upload a photo, PDF or Excel transcript; AI fills in the courses.' } },
      { x: 95.5, y: 22.5, vi: { title: 'Thêm học phần', text: 'Chọn tỷ lệ điểm (10/30/60, 20/30/50, chỉ thi cuối kỳ…) và đánh dấu môn không tính GPA như Thể chất, Quốc phòng.' }, en: { title: 'Add a course', text: 'Pick its score weights and mark courses excluded from GPA (PE, defense…).' } },
      { x: 83.3, y: 65.6, vi: { title: 'Nhập điểm', text: 'Điền chuyên cần, quá trình, cuối kỳ. Xem trước điểm học phần ngay khi gõ.' }, en: { title: 'Enter scores', text: 'Attendance, coursework, final exam, with a live preview of the course score.' } },
      { x: 71.3, y: 80.5, vi: { title: 'Điểm tổng kết', text: 'Điểm hệ 10 và điểm chữ, tự cập nhật GPA khắp app.' }, en: { title: 'Course result', text: '10-point score and letter grade; GPA updates everywhere.' } },
      { x: 92.4, y: 65.6, vi: { title: 'Sửa môn học', text: 'Đổi tín chỉ, tỷ lệ điểm, hay đánh dấu học lại.' }, en: { title: 'Edit a course', text: 'Change credits, weights, or mark it as a retake.' } },
    ],
  },
  {
    id: 'statistics',
    image: '/onboarding/statistics.webp',
    vi: { title: 'Thống kê', body: 'Biểu đồ giúp bạn thấy mình đang tiến bộ hay đi xuống, mạnh yếu ở đâu.' },
    en: { title: 'Statistics', body: 'Charts showing whether you are improving and where you are strong or weak.' },
    pins: [
      { x: 86.9, y: 14, vi: { title: 'Phạm vi', text: 'Xem theo từng năm học hoặc toàn khoá.' }, en: { title: 'Scope', text: 'One academic year or the whole program.' } },
      { x: 57.4, y: 32.8, vi: { title: 'Xu hướng GPA', text: 'GPA từng học kỳ và GPA tích luỹ qua thời gian.' }, en: { title: 'GPA trend', text: 'Semester and cumulative GPA over time.' } },
      { x: 96.9, y: 32.8, vi: { title: 'Tổng kết năm', text: 'GPA và tín chỉ của năm đang chọn.' }, en: { title: 'Year summary', text: 'GPA and credits of the selected year.' } },
      { x: 57.4, y: 74.4, vi: { title: 'Tín chỉ đạt / trượt', text: 'Tỷ lệ qua môn và số tín chỉ còn lại để tốt nghiệp.' }, en: { title: 'Pass / fail credits', text: 'Pass rate and credits left to graduate.' } },
      { x: 96.9, y: 74.4, vi: { title: 'Phân bố điểm chữ', text: 'Bạn có bao nhiêu môn A, B, C…' }, en: { title: 'Grade distribution', text: 'How many A, B, C… you have.' } },
    ],
  },
  {
    id: 'goals',
    image: '/onboarding/goals.webp',
    vi: { title: 'Mục tiêu & lập kế hoạch', body: 'Biết chính xác cần bao nhiêu điểm để đạt mục tiêu, và học lại môn nào có lợi nhất.' },
    en: { title: 'Goals & planning', body: 'Know exactly what you need to reach your goal, and which retake helps most.' },
    pins: [
      { x: 39.8, y: 42, vi: { title: 'Dự đoán điểm thi', text: 'Cần thi cuối kỳ bao nhiêu để được B+, A…?' }, en: { title: 'Final exam prediction', text: 'What final exam score do you need for a B+ or an A?' } },
      { x: 58.6, y: 42, vi: { title: 'Mục tiêu GPA', text: 'Đặt GPA tốt nghiệp mong muốn và xem có khả thi không.' }, en: { title: 'GPA goal', text: 'Set the graduation GPA you want and check feasibility.' } },
      { x: 77.3, y: 42, vi: { title: 'Giả lập điểm số', text: 'Thử "nếu kỳ này được toàn B thì GPA bao nhiêu?" mà không ảnh hưởng dữ liệu thật.' }, en: { title: 'What-if simulation', text: '"If I get all Bs this term, what is my GPA?" without touching real data.' } },
      { x: 96.9, y: 39.8, vi: { title: 'Học cải thiện', text: 'Xếp hạng các môn nên học lại theo mức GPA tăng thêm.' }, en: { title: 'Retake planner', text: 'Courses ranked by how much a retake raises your GPA.' } },
      { x: 96.1, y: 72.5, vi: { title: 'GPA tăng thêm', text: 'Ví dụ: học lại Xác suất thống kê đạt B+ thì GPA tích luỹ tăng 0.30.' }, en: { title: 'GPA gain', text: 'E.g. retaking Probability for a B+ adds 0.30 to your GPA.' } },
    ],
  },
  {
    id: 'owl',
    image: '/onboarding/owl.webp',
    vi: { title: 'Cú Mít – trợ lý học tập AI', body: 'Cú Mít đọc được kết quả học tập của bạn để tư vấn sát với tình hình thật.' },
    en: { title: 'Mit the Owl – your AI study buddy', body: 'Mit reads your academic record to give advice that fits your situation.' },
    pins: [
      { x: 90.7, y: 88.8, vi: { title: 'Bấm vào cú', text: 'Mở khung chat ở bất kỳ trang nào. Kéo thả để đổi chỗ, cú còn phản ứng khi bạn nhập điểm.' }, en: { title: 'Tap the owl', text: 'Opens the chat on any page. Drag it around; it also reacts to your new scores.' } },
      { x: 88.5, y: 62.9, vi: { title: 'Câu hỏi gợi ý', text: 'Gợi ý thay đổi theo trang bạn đang xem.' }, en: { title: 'Suggested questions', text: 'They change with the page you are on.' } },
      { x: 61.5, y: 88.1, vi: { title: 'Gửi kèm ảnh/PDF', text: 'Gửi ảnh bảng điểm, lịch thi… hoặc dán ảnh chụp màn hình bằng Ctrl+V.' }, en: { title: 'Attach images/PDF', text: 'Send a transcript or exam notice, or paste a screenshot with Ctrl+V.' } },
      { x: 79.1, y: 88.1, vi: { title: 'Hỏi bất cứ điều gì', text: '"Cần thi bao nhiêu môn X để được B+?", "Mục tiêu 8.0 có khả thi không?"…' }, en: { title: 'Ask anything', text: '"What do I need on the final for a B+?", "Is an 8.0 goal realistic?"…' } },
      { x: 80.3, y: 30, vi: { title: 'Cuộc trò chuyện & cài đặt', text: 'Mở lại cuộc trò chuyện cũ, đổi tên cú, bật âm thanh hoặc ẩn cú.' }, en: { title: 'Conversations & settings', text: 'Reopen past chats, rename the owl, turn sounds on or hide it.' } },
    ],
  },
  {
    id: 'start',
    vi: { title: 'Sẵn sàng rồi!', body: '' },
    en: { title: 'You are all set!', body: '' },
    pins: [],
  },
];
