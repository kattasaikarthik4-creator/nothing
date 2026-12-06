import os
import json
import re
import csv
import io
from typing import List, Dict, Any, Optional
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import and_
from app.models.models import (
    QuestionPaperUpload, ExtractedQuestion, Question, QuestionOption, 
    Subject, Topic, User, ExtractionStatus, QuestionType,
    Exam, ExamQuestion, ExamAvailability
)
from app.core.config import settings
import fitz  # PyMuPDF
from docx import Document


class QuestionPaperService:
    def __init__(self, db: Session):
        self.db = db
    
    def save_upload(self, file, user_id: int) -> QuestionPaperUpload:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        
        safe_filename = f"{datetime.utcnow().timestamp()}_{file.filename}"
        file_path = os.path.join(settings.UPLOAD_DIR, safe_filename)
        
        content = file.file.read()
        if len(content) > settings.MAX_UPLOAD_SIZE:
            raise ValueError("File size exceeds maximum allowed size")
        
        with open(file_path, "wb") as f:
            f.write(content)
        
        upload = QuestionPaperUpload(
            filename=safe_filename,
            original_filename=file.filename,
            file_path=file_path,
            file_size=len(content),
            mime_type=file.content_type or "application/octet-stream",
            status=ExtractionStatus.UPLOADED,
            created_by=user_id
        )
        self.db.add(upload)
        self.db.commit()
        self.db.refresh(upload)
        
        return upload
    
    def process_upload(self, upload_id: int) -> QuestionPaperUpload:
        upload = self.db.query(QuestionPaperUpload).filter(QuestionPaperUpload.id == upload_id).first()
        if not upload:
            raise ValueError("Upload not found")
        
        upload.status = ExtractionStatus.PROCESSING
        self.db.commit()
        
        try:
            if upload.mime_type == "application/pdf" or upload.original_filename.endswith(".pdf"):
                extracted = self._extract_from_pdf(upload.file_path)
            elif upload.mime_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" or upload.original_filename.endswith(".docx"):
                extracted = self._extract_from_docx(upload.file_path)
            elif upload.mime_type == "text/plain" or upload.original_filename.endswith(".txt"):
                extracted = self._extract_from_txt(upload.file_path)
            elif upload.mime_type == "text/csv" or upload.original_filename.endswith(".csv"):
                extracted = self._extract_from_csv(upload.file_path)
            else:
                raise ValueError("Unsupported file format")
            
            for eq_data in extracted:
                eq = ExtractedQuestion(
                    upload_id=upload.id,
                    **eq_data
                )
                self.db.add(eq)
            
            upload.total_questions_detected = len(extracted)
            upload.valid_questions = sum(1 for eq in extracted if not eq.get("needs_review", False))
            upload.questions_needing_review = sum(1 for eq in extracted if eq.get("needs_review", False))
            upload.status = ExtractionStatus.NEEDS_REVIEW if upload.questions_needing_review > 0 else ExtractionStatus.COMPLETED
            upload.extraction_metadata = json.dumps({"extracted_count": len(extracted)})
            
        except Exception as e:
            upload.status = ExtractionStatus.FAILED
            upload.error_message = str(e)
        
        self.db.commit()
        self.db.refresh(upload)
        return upload
    
    def _extract_from_pdf(self, file_path: str) -> List[Dict[str, Any]]:
        doc = fitz.open(file_path)
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        return self._parse_questions(text)
    
    def _extract_from_docx(self, file_path: str) -> List[Dict[str, Any]]:
        doc = Document(file_path)
        text = "\n".join([para.text for para in doc.paragraphs])
        return self._parse_questions(text)
    
    def _extract_from_txt(self, file_path: str) -> List[Dict[str, Any]]:
        with open(file_path, "r", encoding="utf-8") as f:
            text = f.read()
        return self._parse_questions(text)
    
    def _extract_from_csv(self, file_path: str) -> List[Dict[str, Any]]:
        questions = []
        with open(file_path, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                options = []
                for key in ["option_a", "option_b", "option_c", "option_d", "option_e", "option_f"]:
                    if row.get(key):
                        options.append({"option_text": row[key], "is_correct": False})
                
                correct_answer = row.get("correct_answer", "").upper()
                if correct_answer:
                    for i, opt in enumerate(options):
                        if chr(65 + i) in correct_answer:
                            opt["is_correct"] = True
                
                question_type = QuestionType.MULTIPLE_SELECT if len(correct_answer) > 1 else QuestionType.SINGLE_SELECT
                
                questions.append({
                    "question_text": row.get("question_text", ""),
                    "question_type": question_type,
                    "options": options,
                    "correct_answer": correct_answer,
                    "explanation": row.get("explanation", ""),
                    "subject": row.get("subject", ""),
                    "topic": row.get("topic", ""),
                    "difficulty": row.get("difficulty", "medium"),
                    "marks": float(row.get("marks", 4.0)),
                    "negative_marks": float(row.get("negative_marks", 1.0)),
                    "needs_review": not bool(correct_answer),
                    "review_reason": "Missing correct answer" if not correct_answer else None
                })
        return questions
    
    def _parse_questions(self, text: str) -> List[Dict[str, Any]]:
        questions = []
        
        patterns = [
            r'(?:^|\n)\s*(\d+)[\.\:\)]\s*(.+?)(?=\n\s*\d+[\.\:\)]|\Z)',
            r'(?:^|\n)\s*Q(\d+)[\.\:\)]\s*(.+?)(?=\n\s*Q\d+[\.\:\)]|\Z)',
            r'(?:^|\n)\s*Question\s+(\d+)[\.\:\)]\s*(.+?)(?=\n\s*Question\s+\d+[\.\:\)]|\Z)',
        ]
        
        question_blocks = []
        for pattern in patterns:
            matches = list(re.finditer(pattern, text, re.DOTALL | re.IGNORECASE))
            if matches:
                question_blocks = matches
                break
        
        if not question_blocks:
            lines = text.split('\n')
            current_question = ""
            for line in lines:
                if re.match(r'^\s*\d+[\.\:\)]', line.strip()):
                    if current_question:
                        question_blocks.append(current_question)
                    current_question = line
                else:
                    current_question += "\n" + line
            if current_question:
                question_blocks.append(current_question)
            question_blocks = [type('obj', (object,), {'group': lambda self, i: current_question if i==0 else None})() for current_question in question_blocks]
        
        for block in question_blocks:
            block_text = block.group(0) if hasattr(block, 'group') else block
            parsed = self._parse_single_question(block_text)
            if parsed:
                questions.append(parsed)
        
        return questions
    
    def _parse_single_question(self, text: str) -> Optional[Dict[str, Any]]:
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        if not lines:
            return None
        
        first_line = lines[0]
        question_match = re.match(r'^\s*(\d+|Q\d+|Question\s+\d+)[\.\:\)]\s*(.+)', first_line, re.IGNORECASE)
        if not question_match:
            return None
        
        question_text = question_match.group(2).strip()
        
        options = []
        correct_answer = ""
        explanation = ""
        
        option_pattern = re.compile(r'^[\s\(]*([A-F])[\.\)]\s*(.+)$', re.IGNORECASE)
        answer_key_patterns = [
            re.compile(r'(?:^|\n)\s*(?:Answer|Correct|Key)[\s\:]*([A-F][,\s]*)+', re.IGNORECASE),
            re.compile(r'(?:^|\n)\s*Ans[\.\:]\s*([A-F][,\s]*)+', re.IGNORECASE),
        ]
        
        in_options = False
        for line in lines[1:]:
            opt_match = option_pattern.match(line)
            if opt_match:
                in_options = True
                option_letter = opt_match.group(1).upper()
                option_text = opt_match.group(2).strip()
                options.append({
                    "option_text": option_text,
                    "is_correct": False,
                    "letter": option_letter
                })
                continue
            
            if in_options and not opt_match and not any(p.search(line) for p in answer_key_patterns):
                if options:
                    options[-1]["option_text"] += " " + line
                continue
            
            for pattern in answer_key_patterns:
                match = pattern.search(line)
                if match:
                    correct_answer = match.group(1).strip().upper().replace(" ", "")
                    break
            
            if re.match(r'(?:^|\n)\s*(?:Explanation|Explain)[\s\:]*', line, re.IGNORECASE):
                explanation = re.sub(r'(?:^|\n)\s*(?:Explanation|Explain)[\s\:]*', '', line, flags=re.IGNORECASE).strip()
        
        for opt in options:
            if opt["letter"] in correct_answer:
                opt["is_correct"] = True
        
        question_type = QuestionType.MULTIPLE_SELECT if len(correct_answer) > 1 else QuestionType.SINGLE_SELECT
        
        subject = ""
        topic = ""
        subject_match = re.search(r'(?:Subject|Topic)[\s\:]*([^\n]+)', text, re.IGNORECASE)
        if subject_match:
            parts = subject_match.group(1).split('/')
            subject = parts[0].strip()
            if len(parts) > 1:
                topic = parts[1].strip()
        
        needs_review = not bool(correct_answer) or len(options) < 2
        review_reasons = []
        if not correct_answer:
            review_reasons.append("Missing correct answer")
        if len(options) < 2:
            review_reasons.append("Less than 2 options")
        
        return {
            "question_text": question_text,
            "question_type": question_type,
            "options": [{"option_text": o["option_text"], "is_correct": o["is_correct"]} for o in options],
            "correct_answer": correct_answer,
            "explanation": explanation,
            "subject": subject,
            "topic": topic,
            "difficulty": "medium",
            "marks": 4.0,
            "negative_marks": 1.0,
            "needs_review": needs_review,
            "review_reason": "; ".join(review_reasons) if review_reasons else None
        }
    
    def get_upload_status(self, upload_id: int) -> Optional[QuestionPaperUpload]:
        return self.db.query(QuestionPaperUpload).filter(QuestionPaperUpload.id == upload_id).first()
    
    def get_extracted_questions(self, upload_id: int) -> List[ExtractedQuestion]:
        return self.db.query(ExtractedQuestion).filter(ExtractedQuestion.upload_id == upload_id).all()
    
    def update_extracted_question(self, upload_id: int, question_id: int, data: Dict[str, Any]) -> Optional[ExtractedQuestion]:
        eq = self.db.query(ExtractedQuestion).filter(
            and_(
                ExtractedQuestion.id == question_id,
                ExtractedQuestion.upload_id == upload_id
            )
        ).first()
        
        if not eq:
            return None
        
        for key, value in data.items():
            if hasattr(eq, key) and key not in ["id", "upload_id", "created_at"]:
                if key == "options" and isinstance(value, list):
                    setattr(eq, key, json.dumps(value))
                else:
                    setattr(eq, key, value)
        
        eq.updated_at = datetime.utcnow()
        self.db.commit()
        self.db.refresh(eq)
        return eq
    
    def delete_extracted_question(self, upload_id: int, question_id: int) -> bool:
        eq = self.db.query(ExtractedQuestion).filter(
            and_(
                ExtractedQuestion.id == question_id,
                ExtractedQuestion.upload_id == upload_id
            )
        ).first()
        
        if not eq:
            return False
        
        self.db.delete(eq)
        self.db.commit()
        return True
    
    def save_to_question_bank(self, upload_id: int, question_ids: List[int]) -> List[Question]:
        upload = self.db.query(QuestionPaperUpload).filter(QuestionPaperUpload.id == upload_id).first()
        if not upload:
            raise ValueError("Upload not found")
        
        extracted_questions = self.db.query(ExtractedQuestion).filter(
            and_(
                ExtractedQuestion.upload_id == upload_id,
                ExtractedQuestion.id.in_(question_ids),
                ExtractedQuestion.is_selected == True
            )
        ).all()
        
        saved_questions = []
        for eq in extracted_questions:
            subject = None
            if eq.subject:
                subject = self.db.query(Subject).filter(Subject.name == eq.subject).first()
                if not subject:
                    subject = Subject(name=eq.subject)
                    self.db.add(subject)
                    self.db.flush()
            
            topic = None
            if eq.topic and subject:
                topic = self.db.query(Topic).filter(
                    and_(Topic.name == eq.topic, Topic.subject_id == subject.id)
                ).first()
                if not topic:
                    topic = Topic(name=eq.topic, subject_id=subject.id)
                    self.db.add(topic)
                    self.db.flush()
            
            question = Question(
                question_text=eq.question_text,
                question_type=eq.question_type,
                explanation=eq.explanation,
                subject_id=subject.id if subject else None,
                topic_id=topic.id if topic else None,
                difficulty=eq.difficulty,
                marks=eq.marks,
                negative_marks=eq.negative_marks,
                created_by=upload.created_by
            )
            self.db.add(question)
            self.db.flush()
            
            options_data = json.loads(eq.options) if eq.options else []
            for idx, opt_data in enumerate(options_data):
                option = QuestionOption(
                    question_id=question.id,
                    option_text=opt_data.get("option_text", ""),
                    is_correct=opt_data.get("is_correct", False),
                    option_order=idx
                )
                self.db.add(option)
            
            eq.is_selected = True
            saved_questions.append(question)
        
        self.db.commit()
        return saved_questions
    
    def create_exam_from_upload(self, upload_id: int, exam_data: Dict[str, Any]) -> Exam:
        upload = self.db.query(QuestionPaperUpload).filter(QuestionPaperUpload.id == upload_id).first()
        if not upload:
            raise ValueError("Upload not found")
        
        selected_questions = self.db.query(ExtractedQuestion).filter(
            and_(
                ExtractedQuestion.upload_id == upload_id,
                ExtractedQuestion.is_selected == True,
                ExtractedQuestion.id.in_(exam_data["question_ids"])
            )
        ).all()
        
        if not selected_questions:
            raise ValueError("No questions selected")
        
        for eq in selected_questions:
            if eq.needs_review and not eq.correct_answer:
                raise ValueError(f"Question {eq.id} is missing correct answer")
        
        exam = Exam(
            title=exam_data["exam_title"],
            description=exam_data.get("exam_description"),
            subject_id=exam_data["subject_id"],
            duration_minutes=exam_data["duration_minutes"],
            marks_per_question=exam_data["marks_per_question"],
            negative_marking=exam_data["negative_marking"],
            availability=exam_data.get("availability", ExamAvailability.DRAFT),
            randomize_questions=exam_data.get("randomize_questions", False),
            randomize_options=exam_data.get("randomize_options", False),
            created_by=upload.created_by
        )
        self.db.add(exam)
        self.db.flush()
        
        for idx, eq in enumerate(selected_questions):
            eq.is_selected = True
            exam_question = ExamQuestion(
                exam_id=exam.id,
                question_id=eq.id,
                question_order=idx
            )
            self.db.add(exam_question)
        
        exam.total_marks = len(selected_questions) * exam.marks_per_question
        self.db.commit()
        self.db.refresh(exam)
        
        return exam
    
    def get_user_uploads(self, user_id: int) -> List[QuestionPaperUpload]:
        return self.db.query(QuestionPaperUpload).filter(
            QuestionPaperUpload.created_by == user_id
        ).order_by(QuestionPaperUpload.created_at.desc()).all()