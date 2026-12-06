from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.api.deps import get_current_admin
from app.services.exam_service import ExamService
from app.services.question_paper_service import QuestionPaperService
from app.services.analytics_service import AnalyticsService
from app.schemas.schemas import (
    SubjectCreate, SubjectUpdate, SubjectResponse,
    TopicCreate, TopicUpdate, TopicResponse,
    QuestionCreate, QuestionUpdate, QuestionResponse, QuestionListResponse,
    ExamCreate, ExamUpdate, ExamResponse, ExamListResponse,
    ExamAttemptResponse, AdminStatsResponse,
    QuestionPaperUploadResponse, ExtractedQuestionResponse,
    ExtractedQuestionUpdate, SaveToBankRequest, CreateExamFromUploadRequest
)
from app.models.models import Subject, Topic, Question, Exam, ExamQuestion, ExamAvailability, User, UserRole


router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats", response_model=AdminStatsResponse)
def get_admin_stats(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    analytics_service = AnalyticsService(db)
    return analytics_service.get_admin_stats()


# Subject Management
@router.post("/subjects", response_model=SubjectResponse)
def create_subject(
    subject_data: SubjectCreate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    existing = db.query(Subject).filter(Subject.name == subject_data.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Subject already exists")
    
    subject = Subject(**subject_data.model_dump())
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.get("/subjects", response_model=List[SubjectResponse])
def list_subjects(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return db.query(Subject).all()


@router.get("/subjects/{subject_id}", response_model=SubjectResponse)
def get_subject(
    subject_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    return subject


@router.put("/subjects/{subject_id}", response_model=SubjectResponse)
def update_subject(
    subject_id: int,
    subject_data: SubjectUpdate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    for key, value in subject_data.model_dump(exclude_unset=True).items():
        setattr(subject, key, value)
    
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/subjects/{subject_id}")
def delete_subject(
    subject_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    db.delete(subject)
    db.commit()
    return {"message": "Subject deleted"}


# Topic Management
@router.post("/topics", response_model=TopicResponse)
def create_topic(
    topic_data: TopicCreate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == topic_data.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    topic = Topic(**topic_data.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


@router.get("/topics", response_model=List[TopicResponse])
def list_topics(
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Topic)
    if subject_id:
        query = query.filter(Topic.subject_id == subject_id)
    return query.all()


@router.put("/topics/{topic_id}", response_model=TopicResponse)
def update_topic(
    topic_id: int,
    topic_data: TopicUpdate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    topic = db.query(Topic).filter(Topic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    
    for key, value in topic_data.model_dump(exclude_unset=True).items():
        setattr(topic, key, value)
    
    db.commit()
    db.refresh(topic)
    return topic


@router.delete("/topics/{topic_id}")
def delete_topic(
    topic_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    topic = db.query(Topic).filter(Topic.id == topic_id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    
    db.delete(topic)
    db.commit()
    return {"message": "Topic deleted"}


# Question Management
@router.post("/questions", response_model=QuestionResponse)
def create_question(
    question_data: QuestionCreate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == question_data.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    if question_data.topic_id:
        topic = db.query(Topic).filter(Topic.id == question_data.topic_id).first()
        if not topic:
            raise HTTPException(status_code=404, detail="Topic not found")
    
    question = Question(
        question_text=question_data.question_text,
        question_type=question_data.question_type,
        explanation=question_data.explanation,
        subject_id=question_data.subject_id,
        topic_id=question_data.topic_id,
        difficulty=question_data.difficulty,
        marks=question_data.marks,
        negative_marks=question_data.negative_marks,
        created_by=current_user.id
    )
    db.add(question)
    db.flush()
    
    for idx, opt_data in enumerate(question_data.options):
        option = QuestionOption(
            question_id=question.id,
            option_text=opt_data.option_text,
            is_correct=opt_data.is_correct,
            option_order=opt_data.option_order or idx
        )
        db.add(option)
    
    db.commit()
    db.refresh(question)
    return question


@router.get("/questions", response_model=List[QuestionListResponse])
def list_questions(
    subject_id: Optional[int] = None,
    topic_id: Optional[int] = None,
    difficulty: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Question)
    
    if subject_id:
        query = query.filter(Question.subject_id == subject_id)
    if topic_id:
        query = query.filter(Question.topic_id == topic_id)
    if difficulty:
        query = query.filter(Question.difficulty == difficulty)
    
    total = query.count()
    questions = query.order_by(Question.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    
    return questions


@router.get("/questions/{question_id}", response_model=QuestionResponse)
def get_question(
    question_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return question


@router.put("/questions/{question_id}", response_model=QuestionResponse)
def update_question(
    question_id: int,
    question_data: QuestionUpdate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    update_data = question_data.model_dump(exclude_unset=True, exclude={"options"})
    for key, value in update_data.items():
        setattr(question, key, value)
    
    if question_data.options is not None:
        db.query(QuestionOption).filter(QuestionOption.question_id == question_id).delete()
        for idx, opt_data in enumerate(question_data.options):
            option = QuestionOption(
                question_id=question_id,
                option_text=opt_data.option_text,
                is_correct=opt_data.is_correct,
                option_order=opt_data.option_order or idx
            )
            db.add(option)
    
    db.commit()
    db.refresh(question)
    return question


@router.delete("/questions/{question_id}")
def delete_question(
    question_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    db.delete(question)
    db.commit()
    return {"message": "Question deleted"}


# Exam Management
@router.post("/exams", response_model=ExamResponse)
def create_exam(
    exam_data: ExamCreate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    subject = db.query(Subject).filter(Subject.id == exam_data.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    exam = Exam(
        title=exam_data.title,
        description=exam_data.description,
        subject_id=exam_data.subject_id,
        duration_minutes=exam_data.duration_minutes,
        marks_per_question=exam_data.marks_per_question,
        negative_marking=exam_data.negative_marking,
        availability=exam_data.availability,
        randomize_questions=exam_data.randomize_questions,
        randomize_options=exam_data.randomize_options,
        question_selection_method=exam_data.question_selection_method,
        created_by=current_user.id
    )
    db.add(exam)
    db.flush()
    
    for idx, q_id in enumerate(exam_data.question_ids):
        eq = ExamQuestion(exam_id=exam.id, question_id=q_id, question_order=idx)
        db.add(eq)
    
    exam.total_marks = len(exam_data.question_ids) * exam_data.marks_per_question
    db.commit()
    db.refresh(exam)
    return exam


@router.get("/exams", response_model=List[ExamListResponse])
def list_exams(
    availability: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Exam)
    if availability:
        query = query.filter(Exam.availability == availability)
    
    exams = query.order_by(Exam.created_at.desc()).all()
    
    return [
        {
            "id": e.id,
            "title": e.title,
            "description": e.description,
            "subject_id": e.subject_id,
            "subject_name": e.subject.name,
            "duration_minutes": e.duration_minutes,
            "total_marks": e.total_marks,
            "marks_per_question": e.marks_per_question,
            "negative_marking": e.negative_marking,
            "availability": e.availability.value,
            "question_count": len(e.questions),
            "created_at": e.created_at,
            "published_at": e.published_at
        }
        for e in exams
    ]


@router.get("/exams/{exam_id}", response_model=ExamResponse)
def get_exam(
    exam_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    return exam


@router.put("/exams/{exam_id}", response_model=ExamResponse)
def update_exam(
    exam_id: int,
    exam_data: ExamUpdate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    
    update_data = exam_data.model_dump(exclude_unset=True, exclude={"question_ids"})
    for key, value in update_data.items():
        setattr(exam, key, value)
    
    if exam_data.question_ids is not None:
        db.query(ExamQuestion).filter(ExamQuestion.exam_id == exam_id).delete()
        for idx, q_id in enumerate(exam_data.question_ids):
            eq = ExamQuestion(exam_id=exam.id, question_id=q_id, question_order=idx)
            db.add(eq)
        exam.total_marks = len(exam_data.question_ids) * exam.marks_per_question
    
    db.commit()
    db.refresh(exam)
    return exam


@router.delete("/exams/{exam_id}")
def delete_exam(
    exam_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    
    db.delete(exam)
    db.commit()
    return {"message": "Exam deleted"}


@router.post("/exams/{exam_id}/publish")
def publish_exam(
    exam_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    
    if len(exam.questions) == 0:
        raise HTTPException(status_code=400, detail="Cannot publish exam with no questions")
    
    exam.availability = ExamAvailability.PUBLISHED
    exam.published_at = datetime.utcnow()
    db.commit()
    return {"message": "Exam published successfully"}


@router.post("/exams/{exam_id}/unpublish")
def unpublish_exam(
    exam_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    
    exam.availability = ExamAvailability.UNPUBLISHED
    db.commit()
    return {"message": "Exam unpublished successfully"}


@router.get("/exams/{exam_id}/attempts", response_model=List[ExamAttemptResponse])
def get_exam_attempts(
    exam_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    exam = db.query(Exam).filter(Exam.id == exam_id).first()
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    
    return exam.attempts


# Question Paper Upload
@router.post("/question-papers/upload", response_model=QuestionPaperUploadResponse)
async def upload_question_paper(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    
    allowed_types = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "text/csv"]
    allowed_extensions = [".pdf", ".docx", ".txt", ".csv"]
    
    file_ext = "." + file.filename.split(".")[-1].lower() if "." in file.filename else ""
    if file.content_type not in allowed_types or file_ext not in allowed_extensions:
        raise HTTPException(status_code=400, detail="Unsupported file format. Use PDF, DOCX, TXT, or CSV.")
    
    upload = service.save_upload(file, current_user.id)
    return upload


@router.post("/question-papers/{upload_id}/process", response_model=QuestionPaperUploadResponse)
def process_question_paper(
    upload_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    upload = service.process_upload(upload_id)
    if not upload:
        raise HTTPException(status_code=404, detail="Upload not found")
    return upload


@router.get("/question-papers/{upload_id}", response_model=QuestionPaperUploadResponse)
def get_upload_status(
    upload_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    upload = service.get_upload_status(upload_id)
    if not upload:
        raise HTTPException(status_code=404, detail="Upload not found")
    return upload


@router.get("/question-papers/{upload_id}/questions", response_model=List[ExtractedQuestionResponse])
def get_extracted_questions(
    upload_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    questions = service.get_extracted_questions(upload_id)
    return questions


@router.put("/question-papers/{upload_id}/questions/{question_id}", response_model=ExtractedQuestionResponse)
def update_extracted_question(
    upload_id: int,
    question_id: int,
    question_data: ExtractedQuestionUpdate,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    updated = service.update_extracted_question(upload_id, question_id, question_data.model_dump(exclude_unset=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Question not found")
    return updated


@router.delete("/question-papers/{upload_id}/questions/{question_id}")
def delete_extracted_question(
    upload_id: int,
    question_id: int,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    success = service.delete_extracted_question(upload_id, question_id)
    if not success:
        raise HTTPException(status_code=404, detail="Question not found")
    return {"message": "Question deleted"}


@router.post("/question-papers/{upload_id}/save-to-bank", response_model=List[QuestionResponse])
def save_to_question_bank(
    upload_id: int,
    request: SaveToBankRequest,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    questions = service.save_to_question_bank(upload_id, request.question_ids)
    return questions


@router.post("/question-papers/{upload_id}/create-exam", response_model=ExamResponse)
def create_exam_from_upload(
    upload_id: int,
    request: CreateExamFromUploadRequest,
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    exam = service.create_exam_from_upload(upload_id, request.model_dump())
    return exam


@router.get("/question-papers", response_model=List[QuestionPaperUploadResponse])
def list_question_papers(
    current_user: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    service = QuestionPaperService(db)
    return service.get_user_uploads(current_user.id)