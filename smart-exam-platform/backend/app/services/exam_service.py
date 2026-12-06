from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import and_, func
from app.models.models import (
    Exam, ExamAttempt, ExamAttemptStatus, Question, QuestionOption, 
    StudentAnswer, QuestionTimeRecord, ExamResult, ExamQuestion,
    User, UserRole
)
from app.schemas.schemas import AnswerSubmit, ExamSubmitRequest
import json


class ExamService:
    def __init__(self, db: Session):
        self.db = db
    
    def get_published_exams(self) -> List[Exam]:
        return self.db.query(Exam).filter(Exam.availability == "published").all()
    
    def get_exam_by_id(self, exam_id: int) -> Optional[Exam]:
        return self.db.query(Exam).filter(Exam.id == exam_id).first()
    
    def start_exam_attempt(self, student_id: int, exam_id: int) -> ExamAttempt:
        exam = self.get_exam_by_id(exam_id)
        if not exam:
            raise ValueError("Exam not found")
        if exam.availability != "published":
            raise ValueError("Exam is not available")
        
        existing_attempt = self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.student_id == student_id,
                ExamAttempt.exam_id == exam_id,
                ExamAttempt.status.in_([
                    ExamAttemptStatus.NOT_STARTED,
                    ExamAttemptStatus.IN_PROGRESS
                ])
            )
        ).first()
        
        if existing_attempt:
            if existing_attempt.status == ExamAttemptStatus.IN_PROGRESS:
                return existing_attempt
            existing_attempt.status = ExamAttemptStatus.IN_PROGRESS
            existing_attempt.started_at = datetime.utcnow()
            existing_attempt.time_remaining_seconds = exam.duration_minutes * 60
            self.db.commit()
            self.db.refresh(existing_attempt)
            return existing_attempt
        
        attempt = ExamAttempt(
            student_id=student_id,
            exam_id=exam_id,
            status=ExamAttemptStatus.IN_PROGRESS,
            started_at=datetime.utcnow(),
            time_remaining_seconds=exam.duration_minutes * 60
        )
        self.db.add(attempt)
        self.db.commit()
        self.db.refresh(attempt)
        
        exam_questions = self.db.query(ExamQuestion).filter(
            ExamQuestion.exam_id == exam_id
        ).order_by(ExamQuestion.question_order).all()
        
        return attempt
    
    def get_attempt_with_details(self, attempt_id: int, student_id: int) -> Optional[ExamAttempt]:
        return self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.id == attempt_id,
                ExamAttempt.student_id == student_id
            )
        ).first()
    
    def save_answer(self, attempt_id: int, answer_data: AnswerSubmit) -> StudentAnswer:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        if attempt.status not in [ExamAttemptStatus.IN_PROGRESS, ExamAttemptStatus.NOT_STARTED]:
            raise ValueError("Cannot modify answers after submission")
        
        question = self.db.query(Question).filter(Question.id == answer_data.question_id).first()
        if not question:
            raise ValueError("Question not found")
        
        existing_answer = self.db.query(StudentAnswer).filter(
            and_(
                StudentAnswer.attempt_id == attempt_id,
                StudentAnswer.question_id == answer_data.question_id
            )
        ).first()
        
        selected_options_json = json.dumps(answer_data.selected_options)
        
        if existing_answer:
            existing_answer.selected_options = selected_options_json
            existing_answer.answered_at = datetime.utcnow()
            self.db.commit()
            self.db.refresh(existing_answer)
            return existing_answer
        
        answer = StudentAnswer(
            attempt_id=attempt_id,
            question_id=answer_data.question_id,
            selected_options=selected_options_json
        )
        self.db.add(answer)
        self.db.commit()
        self.db.refresh(answer)
        return answer
    
    def save_answers_bulk(self, attempt_id: int, answers: List[AnswerSubmit]) -> List[StudentAnswer]:
        saved_answers = []
        for answer_data in answers:
            saved_answers.append(self.save_answer(attempt_id, answer_data))
        return saved_answers
    
    def update_question_time(self, attempt_id: int, question_id: int, time_spent: int) -> QuestionTimeRecord:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        time_record = self.db.query(QuestionTimeRecord).filter(
            and_(
                QuestionTimeRecord.attempt_id == attempt_id,
                QuestionTimeRecord.question_id == question_id
            )
        ).first()
        
        if time_record:
            time_record.time_spent_seconds += time_spent
            time_record.last_viewed_at = datetime.utcnow()
            self.db.commit()
            self.db.refresh(time_record)
        else:
            time_record = QuestionTimeRecord(
                attempt_id=attempt_id,
                question_id=question_id,
                time_spent_seconds=time_spent,
                last_viewed_at=datetime.utcnow()
            )
            self.db.add(time_record)
            self.db.commit()
            self.db.refresh(time_record)
        
        return time_record
    
    def update_exam_time_remaining(self, attempt_id: int, time_remaining: int) -> ExamAttempt:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        attempt.time_remaining_seconds = max(0, time_remaining)
        self.db.commit()
        self.db.refresh(attempt)
        return attempt
    
    def calculate_result(self, attempt_id: int) -> ExamResult:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        exam = attempt.exam
        exam_questions = self.db.query(ExamQuestion).filter(
            ExamQuestion.exam_id == exam.id
        ).all()
        
        question_ids = [eq.question_id for eq in exam_questions]
        questions = self.db.query(Question).filter(Question.id.in_(question_ids)).all()
        question_map = {q.id: q for q in questions}
        
        answers = self.db.query(StudentAnswer).filter(
            StudentAnswer.attempt_id == attempt_id
        ).all()
        answer_map = {a.question_id: a for a in answers}
        
        total_questions = len(exam_questions)
        answered_questions = len(answers)
        unanswered_questions = total_questions - answered_questions
        
        correct_answers = 0
        incorrect_answers = 0
        total_marks = 0
        marks_obtained = 0
        negative_marks_total = 0
        
        for eq in exam_questions:
            question = question_map.get(eq.question_id)
            if not question:
                continue
            
            marks = eq.marks_override if eq.marks_override is not None else exam.marks_per_question
            negative_marks = eq.negative_marks_override if eq.negative_marks_override is not None else exam.negative_marking
            
            total_marks += marks
            
            answer = answer_map.get(eq.question_id)
            if not answer:
                continue
            
            selected_options = json.loads(answer.selected_options) if answer.selected_options else []
            correct_options = self.db.query(QuestionOption.id).filter(
                and_(
                    QuestionOption.question_id == question.id,
                    QuestionOption.is_correct == True
                )
            ).all()
            correct_option_ids = [opt.id for opt in correct_options]
            
            is_correct = False
            if question.question_type == "single_select":
                is_correct = len(selected_options) == 1 and selected_options[0] in correct_option_ids
            else:
                is_correct = set(selected_options) == set(correct_option_ids)
            
            answer.is_correct = is_correct
            
            if is_correct:
                correct_answers += 1
                marks_obtained += marks
            else:
                if selected_options:
                    incorrect_answers += 1
                    marks_obtained -= negative_marks
                    negative_marks_total += negative_marks
        
        percentage = (marks_obtained / total_marks * 100) if total_marks > 0 else 0
        accuracy = (correct_answers / total_questions * 100) if total_questions > 0 else 0
        
        time_records = self.db.query(QuestionTimeRecord).filter(
            QuestionTimeRecord.attempt_id == attempt_id
        ).all()
        total_time = sum(tr.time_spent_seconds for tr in time_records)
        avg_time = total_time / total_questions if total_questions > 0 else 0
        
        existing_result = self.db.query(ExamResult).filter(ExamResult.attempt_id == attempt_id).first()
        
        if existing_result:
            existing_result.total_questions = total_questions
            existing_result.answered_questions = answered_questions
            existing_result.unanswered_questions = unanswered_questions
            existing_result.correct_answers = correct_answers
            existing_result.incorrect_answers = incorrect_answers
            existing_result.total_marks = total_marks
            existing_result.marks_obtained = marks_obtained
            existing_result.percentage = percentage
            existing_result.accuracy = accuracy
            existing_result.negative_marks = negative_marks_total
            existing_result.total_time_seconds = total_time
            existing_result.avg_time_per_question = avg_time
            self.db.commit()
            self.db.refresh(existing_result)
            return existing_result
        
        result = ExamResult(
            attempt_id=attempt_id,
            total_questions=total_questions,
            answered_questions=answered_questions,
            unanswered_questions=unanswered_questions,
            correct_answers=correct_answers,
            incorrect_answers=incorrect_answers,
            total_marks=total_marks,
            marks_obtained=marks_obtained,
            percentage=percentage,
            accuracy=accuracy,
            negative_marks=negative_marks_total,
            total_time_seconds=total_time,
            avg_time_per_question=avg_time
        )
        self.db.add(result)
        self.db.commit()
        self.db.refresh(result)
        return result
    
    def submit_exam(self, attempt_id: int, submission_type: str = "MANUAL", auto_submit_reason: str = None) -> ExamResult:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        if attempt.status in [ExamAttemptStatus.SUBMITTED, ExamAttemptStatus.AUTO_SUBMITTED, ExamAttemptStatus.TIME_EXPIRED]:
            existing_result = self.db.query(ExamResult).filter(ExamResult.attempt_id == attempt_id).first()
            if existing_result:
                return existing_result
        
        attempt.status = (
            ExamAttemptStatus.AUTO_SUBMITTED if submission_type == "AUTOMATIC" 
            else ExamAttemptStatus.SUBMITTED if submission_type == "MANUAL"
            else ExamAttemptStatus.TIME_EXPIRED
        )
        attempt.submitted_at = datetime.utcnow()
        attempt.submission_type = submission_type
        attempt.auto_submit_reason = auto_submit_reason
        
        self.db.commit()
        
        result = self.calculate_result(attempt_id)
        
        attempt.total_score = result.marks_obtained
        attempt.percentage = result.percentage
        attempt.accuracy = result.accuracy
        self.db.commit()
        
        return result
    
    def get_exam_analysis(self, attempt_id: int) -> Dict[str, Any]:
        attempt = self.db.query(ExamAttempt).filter(ExamAttempt.id == attempt_id).first()
        if not attempt:
            raise ValueError("Attempt not found")
        
        result = self.db.query(ExamResult).filter(ExamResult.attempt_id == attempt_id).first()
        if not result:
            result = self.calculate_result(attempt_id)
        
        exam_questions = self.db.query(ExamQuestion).filter(
            ExamQuestion.exam_id == attempt.exam_id
        ).order_by(ExamQuestion.question_order).all()
        
        question_ids = [eq.question_id for eq in exam_questions]
        questions = self.db.query(Question).filter(Question.id.in_(question_ids)).all()
        question_map = {q.id: q for q in questions}
        
        answers = self.db.query(StudentAnswer).filter(StudentAnswer.attempt_id == attempt_id).all()
        answer_map = {a.question_id: a for a in answers}
        
        time_records = self.db.query(QuestionTimeRecord).filter(
            QuestionTimeRecord.attempt_id == attempt_id
        ).all()
        time_map = {tr.question_id: tr.time_spent_seconds for tr in time_records}
        
        question_analysis = []
        for idx, eq in enumerate(exam_questions, 1):
            question = question_map.get(eq.question_id)
            if not question:
                continue
            
            answer = answer_map.get(eq.question_id)
            selected_options = json.loads(answer.selected_options) if answer and answer.selected_options else []
            
            correct_options = self.db.query(QuestionOption.id).filter(
                and_(
                    QuestionOption.question_id == question.id,
                    QuestionOption.is_correct == True
                )
            ).all()
            correct_option_ids = [opt.id for opt in correct_options]
            
            options = self.db.query(QuestionOption).filter(QuestionOption.question_id == question.id).all()
            
            is_correct = None
            if answer:
                if question.question_type == "single_select":
                    is_correct = len(selected_options) == 1 and selected_options[0] in correct_option_ids
                else:
                    is_correct = set(selected_options) == set(correct_option_ids)
            
            marks = eq.marks_override if eq.marks_override is not None else attempt.exam.marks_per_question
            negative_marks = eq.negative_marks_override if eq.negative_marks_override is not None else attempt.exam.negative_marking
            
            marks_obtained = 0
            if is_correct is True:
                marks_obtained = marks
            elif is_correct is False and selected_options:
                marks_obtained = -negative_marks
            
            question_analysis.append({
                "question_id": question.id,
                "question_number": idx,
                "question_text": question.question_text,
                "selected_options": selected_options,
                "correct_options": correct_option_ids,
                "explanation": question.explanation,
                "is_correct": is_correct,
                "time_spent_seconds": time_map.get(question.id, 0),
                "topic": question.topic.name if question.topic else None,
                "difficulty": question.difficulty,
                "marks_obtained": marks_obtained,
                "options": [
                    {"id": opt.id, "option_text": opt.option_text, "is_correct": opt.is_correct}
                    for opt in options
                ]
            })
        
        return {
            "exam_id": attempt.exam_id,
            "exam_title": attempt.exam.title,
            "total_score": result.marks_obtained,
            "max_score": result.total_marks,
            "percentage": result.percentage,
            "correct_count": result.correct_answers,
            "incorrect_count": result.incorrect_answers,
            "unanswered_count": result.unanswered_questions,
            "accuracy": result.accuracy,
            "time_taken_seconds": result.total_time_seconds,
            "question_analysis": question_analysis
        }
    
    def get_time_analysis(self, attempt_id: int) -> Dict[str, Any]:
        analysis = self.get_exam_analysis(attempt_id)
        questions = analysis["question_analysis"]
        
        if not questions:
            return {
                "fastest_question": None,
                "slowest_question": None,
                "avg_time_per_question": 0,
                "total_time_used": 0,
                "time_on_correct": 0,
                "time_on_incorrect": 0,
                "questions_longer_than_avg": [],
                "questions_answered_quickly": [],
                "time_chart_data": []
            }
        
        answered_questions = [q for q in questions if q["selected_options"]]
        correct_questions = [q for q in answered_questions if q["is_correct"] is True]
        incorrect_questions = [q for q in answered_questions if q["is_correct"] is False]
        
        times = [q["time_spent_seconds"] for q in answered_questions]
        avg_time = sum(times) / len(times) if times else 0
        
        fastest = min(answered_questions, key=lambda q: q["time_spent_seconds"]) if answered_questions else None
        slowest = max(answered_questions, key=lambda q: q["time_spent_seconds"]) if answered_questions else None
        
        time_on_correct = sum(q["time_spent_seconds"] for q in correct_questions)
        time_on_incorrect = sum(q["time_spent_seconds"] for q in incorrect_questions)
        
        longer_than_avg = [q for q in answered_questions if q["time_spent_seconds"] > avg_time]
        quick_questions = [q for q in answered_questions if q["time_spent_seconds"] < avg_time * 0.5]
        
        chart_data = [
            {"question_number": q["question_number"], "time_spent": q["time_spent_seconds"], "status": "correct" if q["is_correct"] else "incorrect" if q["is_correct"] is False else "unanswered"}
            for q in questions
        ]
        
        return {
            "fastest_question": fastest,
            "slowest_question": slowest,
            "avg_time_per_question": avg_time,
            "total_time_used": sum(times),
            "time_on_correct": time_on_correct,
            "time_on_incorrect": time_on_incorrect,
            "questions_longer_than_avg": longer_than_avg,
            "questions_answered_quickly": quick_questions,
            "time_chart_data": chart_data
        }