from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
from app.database.session import get_db
from app.api.deps import get_current_student
from app.services.exam_service import ExamService
from app.services.analytics_service import AnalyticsService
from app.schemas.schemas import (
    ExamAttemptStartResponse, ExamAttemptResponse, ExamSubmitRequest,
    AnswerSubmitRequest, TimeUpdateRequest, ExamResultResponse,
    ExamAnalysisResponse, TimeAnalysisResponse,
    PerformanceDashboardResponse, ExamHistoryItem,
    StudentDashboardResponse, AvailableExamResponse,
    ExamInstructionsResponse, PaginatedResponse, UserResponse
)
from app.models.models import Exam, ExamAttempt, ExamAttemptStatus, User


router = APIRouter(prefix="/student", tags=["Student"])


@router.get("/dashboard", response_model=StudentDashboardResponse)
def get_dashboard(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    overview = analytics_service.get_student_overview(current_user.id)
    
    exam_service = ExamService(db)
    available_exams = exam_service.get_published_exams()
    
    return {
        "welcome_message": f"Welcome back, {current_user.full_name}!",
        "total_exams_completed": overview["total_exams_completed"],
        "available_exams_count": len(available_exams),
        "avg_percentage": overview["avg_exam_score"],
        "overall_accuracy": overview["overall_accuracy"],
        "total_exam_time": overview["total_exam_time"],
        "strong_topics": [t for t in overview.get("topic_performance", []) if t.get("classification") == "strong"][:5],
        "weak_topics": [t for t in overview.get("topic_performance", []) if t.get("classification") == "weak"][:5],
        "recent_results": overview["recent_results"],
        "performance_improvement": overview["performance_improvement"]
    }


@router.get("/exams", response_model=list[AvailableExamResponse])
def get_available_exams(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    exams = exam_service.get_published_exams()
    
    return [
        {
            "id": exam.id,
            "title": exam.title,
            "subject_name": exam.subject.name,
            "description": exam.description,
            "total_questions": len(exam.questions),
            "duration_minutes": exam.duration_minutes,
            "max_marks": exam.total_marks,
            "difficulty": "medium",
            "published_date": exam.published_at or exam.created_at
        }
        for exam in exams
    ]


@router.get("/exams/{exam_id}/instructions", response_model=ExamInstructionsResponse)
def get_exam_instructions(
    exam_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    exam = exam_service.get_exam_by_id(exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.availability != "published":
        raise HTTPException(status_code=403, detail="Exam is not available")
    
    return {
        "exam_title": exam.title,
        "total_questions": len(exam.questions),
        "duration_minutes": exam.duration_minutes,
        "total_marks": exam.total_marks,
        "negative_marking": exam.negative_marking,
        "instructions": "Read each question carefully. Select the correct answer(s). You can navigate between questions. The exam will auto-submit when time expires or if you switch tabs.",
        "marking_scheme": {
            "correct_answer": exam.marks_per_question,
            "incorrect_answer": -exam.negative_marking,
            "unanswered": 0
        }
    }


@router.post("/attempts/start", response_model=ExamAttemptStartResponse)
def start_exam_attempt(
    exam_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.start_exam_attempt(current_user.id, exam_id)
    
    exam = exam_service.get_exam_by_id(exam_id)
    exam_questions = db.query(ExamQuestion).filter(ExamQuestion.exam_id == exam_id).order_by(ExamQuestion.question_order).all()
    
    questions_data = []
    for eq in exam_questions:
        question = db.query(Question).filter(Question.id == eq.question_id).first()
        if question:
            options = db.query(QuestionOption).filter(QuestionOption.question_id == question.id).all()
            questions_data.append({
                "id": question.id,
                "question_text": question.question_text,
                "question_type": question.question_type.value,
                "explanation": question.explanation,
                "subject_id": question.subject_id,
                "topic_id": question.topic_id,
                "difficulty": question.difficulty,
                "marks": eq.marks_override if eq.marks_override is not None else exam.marks_per_question,
                "negative_marks": eq.negative_marks_override if eq.negative_marks_override is not None else exam.negative_marking,
                "created_at": question.created_at,
                "updated_at": question.updated_at,
                "options": [
                    {"id": opt.id, "option_text": opt.option_text, "is_correct": False, "option_order": opt.option_order}
                    for opt in options
                ]
            })
    
    return {
        "attempt_id": attempt.id,
        "exam": {
            "id": exam.id,
            "title": exam.title,
            "description": exam.description,
            "subject_id": exam.subject_id,
            "duration_minutes": exam.duration_minutes,
            "total_marks": exam.total_marks,
            "marks_per_question": exam.marks_per_question,
            "negative_marking": exam.negative_marking,
            "availability": exam.availability.value,
            "randomize_questions": exam.randomize_questions,
            "randomize_options": exam.randomize_options,
            "question_selection_method": exam.question_selection_method,
            "created_at": exam.created_at,
            "updated_at": exam.updated_at,
            "created_by": exam.created_by,
            "published_at": exam.published_at
        },
        "time_remaining_seconds": attempt.time_remaining_seconds,
        "questions": questions_data
    }


@router.get("/attempts/{attempt_id}", response_model=ExamAttemptResponse)
def get_exam_attempt(
    attempt_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    return attempt


@router.post("/attempts/{attempt_id}/answers")
def save_answers(
    attempt_id: int,
    request: AnswerSubmitRequest,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    if attempt.status not in [ExamAttemptStatus.IN_PROGRESS, ExamAttemptStatus.NOT_STARTED]:
        raise HTTPException(status_code=400, detail="Cannot save answers after submission")
    
    saved_answers = exam_service.save_answers_bulk(attempt_id, request.answers)
    return {"message": f"Saved {len(saved_answers)} answers"}


@router.post("/attempts/{attempt_id}/time")
def update_question_time(
    attempt_id: int,
    request: TimeUpdateRequest,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    if attempt.status not in [ExamAttemptStatus.IN_PROGRESS, ExamAttemptStatus.NOT_STARTED]:
        raise HTTPException(status_code=400, detail="Cannot update time after submission")
    
    time_record = exam_service.update_question_time(attempt_id, request.question_id, request.time_spent_seconds)
    return {"message": "Time updated", "time_spent_seconds": time_record.time_spent_seconds}


@router.post("/attempts/{attempt_id}/submit", response_model=ExamResultResponse)
def submit_exam(
    attempt_id: int,
    request: ExamSubmitRequest = None,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    if attempt.status in [ExamAttemptStatus.SUBMITTED, ExamAttemptStatus.AUTO_SUBMITTED, ExamAttemptStatus.TIME_EXPIRED]:
        raise HTTPException(status_code=400, detail="Exam already submitted")
    
    if request and request.answers:
        exam_service.save_answers_bulk(attempt_id, request.answers)
    
    result = exam_service.submit_exam(attempt_id, "MANUAL")
    return result


@router.get("/attempts/{attempt_id}/result", response_model=ExamResultResponse)
def get_exam_result(
    attempt_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    result = db.query(ExamResult).filter(ExamResult.attempt_id == attempt_id).first()
    if not result:
        result = exam_service.calculate_result(attempt_id)
    return result


@router.get("/attempts/{attempt_id}/analysis", response_model=ExamAnalysisResponse)
def get_exam_analysis(
    attempt_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    analysis = exam_service.get_exam_analysis(attempt_id)
    return analysis


@router.get("/attempts/{attempt_id}/time-analysis", response_model=TimeAnalysisResponse)
def get_time_analysis(
    attempt_id: int,
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    exam_service = ExamService(db)
    attempt = exam_service.get_attempt_with_details(attempt_id, current_user.id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Attempt not found")
    
    analysis = exam_service.get_time_analysis(attempt_id)
    return analysis


@router.get("/analytics/overview", response_model=PerformanceDashboardResponse)
def get_performance_dashboard(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    overview = analytics_service.get_student_overview(current_user.id)
    subject_perf = analytics_service.get_subject_performance(current_user.id)
    topic_perf = analytics_service.get_topic_performance(current_user.id)
    
    strong_topics = [t for t in topic_perf if t["classification"] == "strong"]
    weak_topics = [t for t in topic_perf if t["classification"] == "weak"]
    time_consuming = [t for t in topic_perf if t["classification"] == "time_consuming"]
    
    total_correct = sum(s.get("correct_answers", 0) for s in subject_perf)
    total_incorrect = sum(s.get("incorrect_answers", 0) for s in subject_perf)
    
    return {
        "overview": overview,
        "score_improvement": overview["performance_improvement"],
        "accuracy_chart": [{"date": p["date"], "accuracy": p.get("accuracy", 0)} for p in overview["performance_improvement"]],
        "correct_vs_incorrect": [
            {"label": "Correct", "value": total_correct},
            {"label": "Incorrect", "value": total_incorrect}
        ],
        "time_spent_chart": overview["performance_improvement"],
        "subject_performance": subject_perf,
        "topic_performance": topic_perf,
        "strong_topics": strong_topics,
        "weak_topics": weak_topics,
        "time_consuming_topics": time_consuming
    }


@router.get("/analytics/subjects")
def get_subject_analytics(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    return analytics_service.get_subject_performance(current_user.id)


@router.get("/analytics/topics")
def get_topic_analytics(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    return analytics_service.get_topic_performance(current_user.id)


@router.get("/analytics/time-analysis")
def get_time_analytics(
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    return {"message": "Use /attempts/{id}/time-analysis for specific exam time analysis"}


@router.get("/history", response_model=PaginatedResponse)
def get_exam_history(
    subject_id: Optional[int] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_student),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    return analytics_service.get_exam_history(
        current_user.id, subject_id, start_date, end_date, page, page_size
    )


@router.get("/profile", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_student)):
    return current_user