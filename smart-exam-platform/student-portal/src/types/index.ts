export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'student' | 'admin';
  is_active: boolean;
  created_at: string;
}

export interface Subject {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Topic {
  id: number;
  name: string;
  subject_id: number;
  description: string | null;
  created_at: string;
}

export interface QuestionOption {
  id: number;
  option_text: string;
  is_correct: boolean;
  option_order: number;
}

export interface Question {
  id: number;
  question_text: string;
  question_type: 'single_select' | 'multiple_select';
  explanation: string | null;
  subject_id: number;
  topic_id: number | null;
  difficulty: string;
  marks: number;
  negative_marks: number;
  options: QuestionOption[];
  created_at: string;
}

export interface Exam {
  id: number;
  title: string;
  description: string | null;
  subject_id: number;
  subject_name?: string;
  duration_minutes: number;
  total_marks: number;
  marks_per_question: number;
  negative_marking: number;
  availability: 'draft' | 'published' | 'unpublished';
  randomize_questions: boolean;
  randomize_options: boolean;
  question_selection_method: string;
  questions: ExamQuestion[];
  created_at: string;
  published_at: string | null;
}

export interface ExamQuestion {
  question_id: number;
  question_order: number;
  marks_override: number | null;
  negative_marks_override: number | null;
  question: Question;
}

export interface ExamAttempt {
  id: number;
  student_id: number;
  exam_id: number;
  status: 'not_started' | 'in_progress' | 'submitted' | 'auto_submitted' | 'time_expired';
  started_at: string | null;
  submitted_at: string | null;
  time_remaining_seconds: number | null;
  submission_type: string | null;
  auto_submit_reason: string | null;
  total_score: number;
  percentage: number;
  accuracy: number;
  created_at: string;
  exam?: Exam;
  exam_title?: string;
  subject_name?: string;
  date?: string;
  time_taken_seconds?: number;
}

export interface StudentAnswer {
  id: number;
  attempt_id: number;
  question_id: number;
  selected_options: number[];
  is_correct: boolean | null;
  marks_obtained: number;
  answered_at: string;
}

export interface QuestionTimeRecord {
  id: number;
  attempt_id: number;
  question_id: number;
  time_spent_seconds: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ExamResult {
  id: number;
  attempt_id: number;
  total_questions: number;
  answered_questions: number;
  unanswered_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  total_marks: number;
  marks_obtained: number;
  percentage: number;
  accuracy: number;
  negative_marks: number;
  total_time_seconds: number;
  avg_time_per_question: number;
  created_at: string;
}

export interface QuestionAnalysis {
  question_id: number;
  question_number: number;
  question_text: string;
  selected_options: number[];
  correct_options: number[];
  explanation: string | null;
  is_correct: boolean | null;
  time_spent_seconds: number;
  topic: string | null;
  difficulty: string;
  marks_obtained: number;
  options: QuestionOption[];
}

export interface ExamAnalysis {
  exam_id: number;
  exam_title: string;
  total_score: number;
  max_score: number;
  percentage: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  accuracy: number;
  time_taken_seconds: number;
  question_analysis: QuestionAnalysis[];
}

export interface TimeAnalysis {
  fastest_question: QuestionAnalysis | null;
  slowest_question: QuestionAnalysis | null;
  avg_time_per_question: number;
  total_time_used: number;
  time_on_correct: number;
  time_on_incorrect: number;
  questions_longer_than_avg: QuestionAnalysis[];
  questions_answered_quickly: QuestionAnalysis[];
  time_chart_data: TimeChartData[];
}

export interface TimeChartData {
  question_number: number;
  time_spent: number;
  status: 'correct' | 'incorrect' | 'unanswered';
}

export interface SubjectPerformance {
  subject_id: number;
  subject_name: string;
  total_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  accuracy: number;
  avg_time: number;
}

export interface TopicPerformance {
  topic_id: number;
  topic_name: string;
  subject_name: string;
  questions_attempted: number;
  correct_answers: number;
  incorrect_answers: number;
  accuracy: number;
  avg_time_per_question: number;
  classification: 'strong' | 'weak' | 'time_consuming' | 'average';
}

export interface PerformanceOverview {
  total_exams_completed: number;
  total_questions_attempted: number;
  overall_accuracy: number;
  avg_exam_score: number;
  total_exam_time: number;
  best_exam_score: number;
  correct_answers?: number;
  incorrect_answers?: number;
  unanswered_questions?: number;
  recent_results: ExamAttempt[];
  performance_improvement: PerformancePoint[];
}

export interface PerformancePoint {
  date: string;
  percentage: number;
  exam_title: string;
  time_taken_seconds?: number;
}

export interface PerformanceDashboard {
  overview: PerformanceOverview;
  score_improvement: PerformancePoint[];
  accuracy_chart: { date: string; accuracy: number }[];
  correct_vs_incorrect: { label: string; value: number }[];
  time_spent_chart: PerformancePoint[];
  subject_performance: SubjectPerformance[];
  topic_performance: TopicPerformance[];
  strong_topics: TopicPerformance[];
  weak_topics: TopicPerformance[];
  time_consuming_topics: TopicPerformance[];
}

export interface ExamHistoryItem {
  id: number;
  exam_title: string;
  subject_name: string;
  date: string;
  total_questions: number;
  score: number;
  percentage: number;
  accuracy: number;
  time_taken_seconds: number;
}

export interface AvailableExam {
  id: number;
  title: string;
  subject_name: string;
  description: string | null;
  total_questions: number;
  duration_minutes: number;
  max_marks: number;
  difficulty: string;
  published_date: string;
}

export interface ExamInstructions {
  exam_title: string;
  total_questions: number;
  duration_minutes: number;
  total_marks: number;
  negative_marking: number;
  instructions: string;
  marking_scheme: {
    correct_answer: number;
    incorrect_answer: number;
    unanswered: number;
  };
}

export interface AnswerSubmit {
  question_id: number;
  selected_options: number[];
}

export interface AnswerSubmitRequest {
  answers: AnswerSubmit[];
}

export interface TimeUpdateRequest {
  question_id: number;
  time_spent_seconds: number;
}

export interface ExamSubmitRequest {
  answers?: AnswerSubmit[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface Token {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface UserCreate {
  email: string;
  full_name: string;
  password: string;
}

export interface UserLogin {
  email: string;
  password: string;
}

export interface UserUpdate {
  full_name?: string;
  email?: string;
}

export interface PasswordChange {
  current_password: string;
  new_password: string;
}