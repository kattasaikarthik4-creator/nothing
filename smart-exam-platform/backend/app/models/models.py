from sqlalchemy import (
    Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Enum, 
    Float, UniqueConstraint, Index, Table
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.session import Base
import enum
from datetime import datetime


class UserRole(str, enum.Enum):
    STUDENT = "student"
    ADMIN = "admin"


class ExamAttemptStatus(str, enum.Enum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    AUTO_SUBMITTED = "auto_submitted"
    TIME_EXPIRED = "time_expired"


class QuestionType(str, enum.Enum):
    SINGLE_SELECT = "single_select"
    MULTIPLE_SELECT = "multiple_select"


class ExamAvailability(str, enum.Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    UNPUBLISHED = "unpublished"


class ExtractionStatus(str, enum.Enum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    NEEDS_REVIEW = "needs_review"


class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.STUDENT, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    exam_attempts = relationship("ExamAttempt", back_populates="student")
    refresh_sessions = relationship("RefreshSession", back_populates="user")


class RefreshSession(Base):
    __tablename__ = "refresh_sessions"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    revoked = Column(Boolean, default=False)
    
    user = relationship("User", back_populates="refresh_sessions")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(255), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Subject(Base):
    __tablename__ = "subjects"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, nullable=False)
    description = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    topics = relationship("Topic", back_populates="subject")
    questions = relationship("Question", back_populates="subject")
    exams = relationship("Exam", back_populates="subject")


class Topic(Base):
    __tablename__ = "topics"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    description = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    subject = relationship("Subject", back_populates="topics")
    questions = relationship("Question", back_populates="topic")


class Question(Base):
    __tablename__ = "questions"
    
    id = Column(Integer, primary_key=True, index=True)
    question_text = Column(Text, nullable=False)
    question_type = Column(Enum(QuestionType), default=QuestionType.SINGLE_SELECT, nullable=False)
    explanation = Column(Text)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    topic_id = Column(Integer, ForeignKey("topics.id"), nullable=True)
    difficulty = Column(String(50), default="medium")
    marks = Column(Float, default=4.0)
    negative_marks = Column(Float, default=1.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))
    
    subject = relationship("Subject", back_populates="questions")
    topic = relationship("Topic", back_populates="questions")
    options = relationship("QuestionOption", back_populates="question", cascade="all, delete-orphan")
    exam_questions = relationship("ExamQuestion", back_populates="question")
    time_records = relationship("QuestionTimeRecord", back_populates="question")


class QuestionOption(Base):
    __tablename__ = "question_options"
    
    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False)
    option_text = Column(Text, nullable=False)
    is_correct = Column(Boolean, default=False)
    option_order = Column(Integer, default=0)
    
    question = relationship("Question", back_populates="options")


class ExamQuestion(Base):
    __tablename__ = "exam_questions"
    
    exam_id = Column(Integer, ForeignKey("exams.id"), primary_key=True)
    question_id = Column(Integer, ForeignKey("questions.id"), primary_key=True)
    question_order = Column(Integer, default=0)
    marks_override = Column(Float, nullable=True)
    negative_marks_override = Column(Float, nullable=True)
    
    exam = relationship("Exam", back_populates="exam_questions")
    question = relationship("Question", back_populates="exam_questions")


class Exam(Base):
    __tablename__ = "exams"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    subject_id = Column(Integer, ForeignKey("subjects.id"), nullable=False)
    duration_minutes = Column(Integer, default=60)
    total_marks = Column(Float, default=0)
    marks_per_question = Column(Float, default=4.0)
    negative_marking = Column(Float, default=1.0)
    availability = Column(Enum(ExamAvailability), default=ExamAvailability.DRAFT)
    randomize_questions = Column(Boolean, default=False)
    randomize_options = Column(Boolean, default=False)
    question_selection_method = Column(String(50), default="manual")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))
    published_at = Column(DateTime(timezone=True), nullable=True)
    
    subject = relationship("Subject", back_populates="exams")
    exam_questions = relationship("ExamQuestion", back_populates="exam", cascade="all, delete-orphan")
    attempts = relationship("ExamAttempt", back_populates="exam")
    
    @property
    def questions(self):
        return [eq.question for eq in self.exam_questions]


class ExamAttempt(Base):
    __tablename__ = "exam_attempts"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    exam_id = Column(Integer, ForeignKey("exams.id"), nullable=False)
    status = Column(Enum(ExamAttemptStatus), default=ExamAttemptStatus.NOT_STARTED)
    started_at = Column(DateTime(timezone=True), nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    time_remaining_seconds = Column(Integer, nullable=True)
    submission_type = Column(String(50), nullable=True)
    auto_submit_reason = Column(String(255), nullable=True)
    total_score = Column(Float, default=0)
    percentage = Column(Float, default=0)
    accuracy = Column(Float, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    student = relationship("User", back_populates="exam_attempts")
    exam = relationship("Exam", back_populates="attempts")
    answers = relationship("StudentAnswer", back_populates="attempt", cascade="all, delete-orphan")
    time_records = relationship("QuestionTimeRecord", back_populates="attempt", cascade="all, delete-orphan")
    result = relationship("ExamResult", back_populates="attempt", uselist=False, cascade="all, delete-orphan")


class StudentAnswer(Base):
    __tablename__ = "student_answers"
    
    id = Column(Integer, primary_key=True, index=True)
    attempt_id = Column(Integer, ForeignKey("exam_attempts.id"), nullable=False)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False)
    selected_options = Column(Text, nullable=True)
    is_correct = Column(Boolean, nullable=True)
    marks_obtained = Column(Float, default=0)
    answered_at = Column(DateTime(timezone=True), server_default=func.now())
    
    attempt = relationship("ExamAttempt", back_populates="answers")
    question = relationship("Question")


class QuestionTimeRecord(Base):
    __tablename__ = "question_time_records"
    
    id = Column(Integer, primary_key=True, index=True)
    attempt_id = Column(Integer, ForeignKey("exam_attempts.id"), nullable=False)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False)
    time_spent_seconds = Column(Integer, default=0)
    last_viewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    attempt = relationship("ExamAttempt", back_populates="time_records")
    question = relationship("Question", back_populates="time_records")
    
    __table_args__ = (UniqueConstraint("attempt_id", "question_id", name="uq_attempt_question_time"),)


class ExamResult(Base):
    __tablename__ = "exam_results"
    
    id = Column(Integer, primary_key=True, index=True)
    attempt_id = Column(Integer, ForeignKey("exam_attempts.id"), unique=True, nullable=False)
    total_questions = Column(Integer, default=0)
    answered_questions = Column(Integer, default=0)
    unanswered_questions = Column(Integer, default=0)
    correct_answers = Column(Integer, default=0)
    incorrect_answers = Column(Integer, default=0)
    total_marks = Column(Float, default=0)
    marks_obtained = Column(Float, default=0)
    percentage = Column(Float, default=0)
    accuracy = Column(Float, default=0)
    negative_marks = Column(Float, default=0)
    total_time_seconds = Column(Integer, default=0)
    avg_time_per_question = Column(Float, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    attempt = relationship("ExamAttempt", back_populates="result")


class QuestionPaperUpload(Base):
    __tablename__ = "question_paper_uploads"
    
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    status = Column(Enum(ExtractionStatus), default=ExtractionStatus.UPLOADED)
    total_questions_detected = Column(Integer, default=0)
    valid_questions = Column(Integer, default=0)
    questions_needing_review = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    extraction_metadata = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    extracted_questions = relationship("ExtractedQuestion", back_populates="upload", cascade="all, delete-orphan")


class ExtractedQuestion(Base):
    __tablename__ = "extracted_questions"
    
    id = Column(Integer, primary_key=True, index=True)
    upload_id = Column(Integer, ForeignKey("question_paper_uploads.id"), nullable=False)
    question_text = Column(Text, nullable=False)
    question_type = Column(Enum(QuestionType), default=QuestionType.SINGLE_SELECT)
    options = Column(Text, nullable=True)
    correct_answer = Column(Text, nullable=True)
    explanation = Column(Text, nullable=True)
    subject = Column(String(255), nullable=True)
    topic = Column(String(255), nullable=True)
    difficulty = Column(String(50), default="medium")
    marks = Column(Float, default=4.0)
    negative_marks = Column(Float, default=1.0)
    needs_review = Column(Boolean, default=False)
    review_reason = Column(Text, nullable=True)
    is_selected = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    upload = relationship("QuestionPaperUpload", back_populates="extracted_questions")