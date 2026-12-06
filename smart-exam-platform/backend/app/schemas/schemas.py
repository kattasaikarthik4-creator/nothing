from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
import json


class UserRole(str, Enum):
    STUDENT = "student"
    ADMIN = "admin"


class ExamAttemptStatus(str, Enum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    AUTO_SUBMITTED = "auto_submitted"
    TIME_EXPIRED = "time_expired"


class QuestionType(str, Enum):
    SINGLE_SELECT = "single_select"
    MULTIPLE_SELECT = "multiple_select"


class ExamAvailability(str, Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    UNPUBLISHED = "unpublished"


class ExtractionStatus(str, Enum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    NEEDS_REVIEW = "needs_review"


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[int] = None
    role: Optional[UserRole] = None


class UserBase(BaseModel):
    email: EmailStr
    full_name: str


class UserCreate(UserBase):
    password: str = Field(..., min_length=8)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(UserBase):
    id: int
    role: UserRole
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


class RefreshSessionCreate(BaseModel):
    user_id: int
    token_hash: str
    expires_at: datetime


class SubjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None


class SubjectCreate(SubjectBase):
    pass


class SubjectUpdate(SubjectBase):
    pass


class SubjectResponse(SubjectBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class TopicBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    subject_id: int
    description: Optional[str] = None


class TopicCreate(TopicBase):
    pass


class TopicUpdate(TopicBase):
    pass


class TopicResponse(TopicBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class QuestionOptionBase(BaseModel):
    option_text: str
    is_correct: bool = False
    option_order: int = 0


class QuestionOptionCreate(QuestionOptionBase):
    pass


class QuestionOptionResponse(QuestionOptionBase):
    id: int
    
    class Config:
        from_attributes = True


class QuestionBase(BaseModel):
    question_text: str
    question_type: QuestionType = QuestionType.SINGLE_SELECT
    explanation: Optional[str] = None
    subject_id: int
    topic_id: Optional[int] = None
    difficulty: str = "medium"
    marks: float = 4.0
    negative_marks: float = 1.0


class QuestionCreate(QuestionBase):
    options: List[QuestionOptionCreate] = Field(..., min_length=2, max_length=6)


class QuestionUpdate(QuestionBase):
    options: Optional[List[QuestionOptionCreate]] = None


class QuestionResponse(QuestionBase):
    id: int
    options: List[QuestionOptionResponse] = []
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None
    
    class Config:
        from_attributes = True


class QuestionListResponse(BaseModel):
    id: int
    question_text: str
    question_type: QuestionType
    subject_id: int
    topic_id: Optional[int] = None
    difficulty: str
    marks: float
    negative_marks: float
    created_at: datetime
    
    class Config:
        from_attributes = True


class ExamQuestionBase(BaseModel):
    question_id: int
    question_order: int = 0
    marks_override: Optional[float] = None
    negative_marks_override: Optional[float] = None


class ExamQuestionCreate(ExamQuestionBase):
    pass


class ExamQuestionResponse(ExamQuestionBase):
    question: QuestionResponse
    
    class Config:
        from_attributes = True


class ExamBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    subject_id: int
    duration_minutes: int = Field(..., gt=0)
    marks_per_question: float = 4.0
    negative_marking: float = 1.0
    availability: ExamAvailability = ExamAvailability.DRAFT
    randomize_questions: bool = False
    randomize_options: bool = False
    question_selection_method: str = "manual"


class ExamCreate(ExamBase):
    question_ids: List[int] = Field(default_factory=list)


class ExamUpdate(ExamBase):
    question_ids: Optional[List[int]] = None


class ExamResponse(ExamBase):
    id: int
    total_marks: float
    questions: List[ExamQuestionResponse] = []
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None
    published_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class ExamListResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    subject_id: int
    subject_name: Optional[str] = None
    duration_minutes: int
    total_marks: float
    marks_per_question: float
    negative_marking: float
    availability: ExamAvailability
    question_count: int
    created_at: datetime
    published_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class ExamAttemptBase(BaseModel):
    exam_id: int


class ExamAttemptCreate(ExamAttemptBase):
    pass


class ExamAttemptStartResponse(BaseModel):
    attempt_id: int
    exam: ExamResponse
    time_remaining_seconds: int
    questions: List[ExamQuestionResponse]
    
    class Config:
        from_attributes = True


class AnswerSubmit(BaseModel):
    question_id: int
    selected_options: List[int] = Field(default_factory=list)


class AnswerSubmitRequest(BaseModel):
    answers: List[AnswerSubmit]


class TimeUpdateRequest(BaseModel):
    question_id: int
    time_spent_seconds: int


class ExamSubmitRequest(BaseModel):
    answers: Optional[List[AnswerSubmit]] = None


class ExamAttemptResponse(BaseModel):
    id: int
    student_id: int
    exam_id: int
    status: ExamAttemptStatus
    started_at: Optional[datetime] = None
    submitted_at: Optional[datetime] = None
    time_remaining_seconds: Optional[int] = None
    submission_type: Optional[str] = None
    auto_submit_reason: Optional[str] = None
    total_score: float
    percentage: float
    accuracy: float
    created_at: datetime
    
    class Config:
        from_attributes = True


class StudentAnswerResponse(BaseModel):
    id: int
    attempt_id: int
    question_id: int
    selected_options: List[int] = []
    is_correct: Optional[bool] = None
    marks_obtained: float
    answered_at: datetime
    
    class Config:
        from_attributes = True


class QuestionTimeRecordResponse(BaseModel):
    id: int
    attempt_id: int
    question_id: int
    time_spent_seconds: int
    last_viewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class ExamResultResponse(BaseModel):
    id: int
    attempt_id: int
    total_questions: int
    answered_questions: int
    unanswered_questions: int
    correct_answers: int
    incorrect_answers: int
    total_marks: float
    marks_obtained: float
    percentage: float
    accuracy: float
    negative_marks: float
    total_time_seconds: int
    avg_time_per_question: float
    created_at: datetime
    
    class Config:
        from_attributes = True


class QuestionAnalysisResponse(BaseModel):
    question_id: int
    question_number: int
    question_text: str
    selected_options: List[int] = []
    correct_options: List[int] = []
    explanation: Optional[str] = None
    is_correct: Optional[bool] = None
    time_spent_seconds: int
    topic: Optional[str] = None
    difficulty: str
    marks_obtained: float
    options: List[QuestionOptionResponse] = []
    
    class Config:
        from_attributes = True


class ExamAnalysisResponse(BaseModel):
    exam_id: int
    exam_title: str
    total_score: float
    max_score: float
    percentage: float
    correct_count: int
    incorrect_count: int
    unanswered_count: int
    accuracy: float
    time_taken_seconds: int
    question_analysis: List[QuestionAnalysisResponse]


class TimeAnalysisResponse(BaseModel):
    fastest_question: Optional[QuestionAnalysisResponse] = None
    slowest_question: Optional[QuestionAnalysisResponse] = None
    avg_time_per_question: float
    total_time_used: int
    time_on_correct: int
    time_on_incorrect: int
    questions_longer_than_avg: List[QuestionAnalysisResponse] = []
    questions_answered_quickly: List[QuestionAnalysisResponse] = []
    time_chart_data: List[Dict[str, Any]] = []


class SubjectPerformance(BaseModel):
    subject_id: int
    subject_name: str
    total_questions: int
    correct_answers: int
    incorrect_answers: int
    accuracy: float
    avg_time: float


class TopicPerformance(BaseModel):
    topic_id: int
    topic_name: str
    subject_name: str
    questions_attempted: int
    correct_answers: int
    incorrect_answers: int
    accuracy: float
    avg_time_per_question: float
    classification: str


class PerformanceOverview(BaseModel):
    total_exams_completed: int
    total_questions_attempted: int
    overall_accuracy: float
    avg_exam_score: float
    total_exam_time: int
    best_exam_score: float
    recent_results: List[ExamAttemptResponse] = []


class PerformanceDashboardResponse(BaseModel):
    overview: PerformanceOverview
    score_improvement: List[Dict[str, Any]] = []
    accuracy_chart: List[Dict[str, Any]] = []
    correct_vs_incorrect: List[Dict[str, Any]] = []
    time_spent_chart: List[Dict[str, Any]] = []
    subject_performance: List[SubjectPerformance] = []
    topic_performance: List[TopicPerformance] = []
    strong_topics: List[TopicPerformance] = []
    weak_topics: List[TopicPerformance] = []
    time_consuming_topics: List[TopicPerformance] = []


class ExamHistoryItem(BaseModel):
    id: int
    exam_title: str
    subject_name: str
    date: datetime
    total_questions: int
    score: float
    percentage: float
    accuracy: float
    time_taken_seconds: int
    
    class Config:
        from_attributes = True


class QuestionPaperUploadCreate(BaseModel):
    pass


class QuestionPaperUploadResponse(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_size: int
    mime_type: str
    status: ExtractionStatus
    total_questions_detected: int
    valid_questions: int
    questions_needing_review: int
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class ExtractedQuestionResponse(BaseModel):
    id: int
    upload_id: int
    question_text: str
    question_type: QuestionType
    options: List[QuestionOptionCreate] = []
    correct_answer: Optional[str] = None
    explanation: Optional[str] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    difficulty: str
    marks: float
    negative_marks: float
    needs_review: bool
    review_reason: Optional[str] = None
    is_selected: bool
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class ExtractedQuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    question_type: Optional[QuestionType] = None
    options: Optional[List[QuestionOptionCreate]] = None
    correct_answer: Optional[str] = None
    explanation: Optional[str] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    difficulty: Optional[str] = None
    marks: Optional[float] = None
    negative_marks: Optional[float] = None
    needs_review: Optional[bool] = None
    is_selected: Optional[bool] = None


class SaveToBankRequest(BaseModel):
    question_ids: List[int]


class CreateExamFromUploadRequest(BaseModel):
    exam_title: str
    exam_description: Optional[str] = None
    subject_id: int
    duration_minutes: int
    marks_per_question: float
    negative_marking: float
    availability: ExamAvailability = ExamAvailability.DRAFT
    randomize_questions: bool = False
    randomize_options: bool = False
    question_ids: List[int]


class AdminStatsResponse(BaseModel):
    total_exams: int
    published_exams: int
    draft_exams: int
    total_questions: int
    total_attempts: int
    recent_activity: List[Dict[str, Any]] = []


class StudentDashboardResponse(BaseModel):
    welcome_message: str
    total_exams_completed: int
    available_exams_count: int
    avg_percentage: float
    overall_accuracy: float
    total_exam_time: int
    strong_topics: List[TopicPerformance] = []
    weak_topics: List[TopicPerformance] = []
    recent_results: List[ExamAttemptResponse] = []
    performance_improvement: List[Dict[str, Any]] = []


class AvailableExamResponse(BaseModel):
    id: int
    title: str
    subject_name: str
    description: Optional[str] = None
    total_questions: int
    duration_minutes: int
    max_marks: float
    difficulty: str
    published_date: datetime
    
    class Config:
        from_attributes = True


class ExamInstructionsResponse(BaseModel):
    exam_title: str
    total_questions: int
    duration_minutes: int
    total_marks: float
    negative_marking: float
    instructions: str
    marking_scheme: Dict[str, float]


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
    total_pages: int