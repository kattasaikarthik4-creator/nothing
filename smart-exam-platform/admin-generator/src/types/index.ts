export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'student' | 'admin';
  is_active: boolean;
  created_at: string;
}

export interface Token {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface SubjectResponse {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface TopicResponse {
  id: number;
  name: string;
  subject_id: number;
  description: string | null;
  created_at: string;
}

export interface QuestionOptionResponse {
  id: number;
  option_text: string;
  is_correct: boolean;
  option_order: number;
}

export interface QuestionResponse {
  id: number;
  question_text: string;
  question_type: 'single_select' | 'multiple_select';
  explanation: string | null;
  subject_id: number;
  topic_id: number | null;
  difficulty: string;
  marks: number;
  negative_marks: number;
  options: QuestionOptionResponse[];
  created_at: string;
  updated_at: string | null;
  created_by: number | null;
}

export interface QuestionListResponse {
  id: number;
  question_text: string;
  question_type: 'single_select' | 'multiple_select';
  subject_id: number;
  topic_id: number | null;
  difficulty: string;
  marks: number;
  negative_marks: number;
  created_at: string;
}

export interface ExamQuestionResponse {
  question_id: number;
  question_order: number;
  marks_override: number | null;
  negative_marks_override: number | null;
  question: QuestionResponse;
}

export interface ExamResponse {
  id: number;
  title: string;
  description: string | null;
  subject_id: number;
  duration_minutes: number;
  total_marks: number;
  marks_per_question: number;
  negative_marking: number;
  availability: 'draft' | 'published' | 'unpublished';
  randomize_questions: boolean;
  randomize_options: boolean;
  question_selection_method: string;
  questions: ExamQuestionResponse[];
  created_at: string;
  updated_at: string | null;
  created_by: number | null;
  published_at: string | null;
}

export interface ExamListResponse {
  id: number;
  title: string;
  description: string | null;
  subject_id: number;
  subject_name: string;
  duration_minutes: number;
  total_marks: number;
  marks_per_question: number;
  negative_marking: number;
  availability: 'draft' | 'published' | 'unpublished';
  question_count: number;
  created_at: string;
  published_at: string | null;
}

export interface ExamAttemptResponse {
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
}

export interface AdminStatsResponse {
  total_exams: number;
  published_exams: number;
  draft_exams: number;
  total_questions: number;
  total_attempts: number;
  recent_activity: Array<{
    id: number;
    student_name: string;
    exam_title: string;
    status: string;
    percentage: number;
    date: string;
  }>;
}

export interface QuestionPaperUploadResponse {
  id: number;
  filename: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  status: 'uploaded' | 'processing' | 'completed' | 'failed' | 'needs_review';
  total_questions_detected: number;
  valid_questions: number;
  questions_needing_review: number;
  error_message: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ExtractedQuestionResponse {
  id: number;
  upload_id: number;
  question_text: string;
  question_type: 'single_select' | 'multiple_select';
  options: Array<{ option_text: string; is_correct: boolean }>;
  correct_answer: string | null;
  explanation: string | null;
  subject: string | null;
  topic: string | null;
  difficulty: string;
  marks: number;
  negative_marks: number;
  needs_review: boolean;
  review_reason: string | null;
  is_selected: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}