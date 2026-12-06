from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, desc, case
from datetime import datetime, timedelta
from app.models.models import (
    ExamAttempt, ExamResult, StudentAnswer, QuestionTimeRecord,
    Question, Exam, Subject, Topic, User, ExamAttemptStatus
)
import json


class AnalyticsService:
    def __init__(self, db: Session):
        self.db = db
    
    def get_student_overview(self, student_id: int) -> Dict[str, Any]:
        completed_attempts = self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.student_id == student_id,
                ExamAttempt.status.in_([
                    ExamAttemptStatus.SUBMITTED,
                    ExamAttemptStatus.AUTO_SUBMITTED,
                    ExamAttemptStatus.TIME_EXPIRED
                ])
            )
        ).all()
        
        if not completed_attempts:
            return {
                "total_exams_completed": 0,
                "total_questions_attempted": 0,
                "overall_accuracy": 0.0,
                "avg_exam_score": 0.0,
                "total_exam_time": 0,
                "best_exam_score": 0.0,
                "recent_results": [],
                "performance_improvement": []
            }
        
        attempt_ids = [a.id for a in completed_attempts]
        results = self.db.query(ExamResult).filter(ExamResult.attempt_id.in_(attempt_ids)).all()
        
        total_exams = len(completed_attempts)
        total_questions = sum(r.total_questions for r in results)
        total_correct = sum(r.correct_answers for r in results)
        overall_accuracy = (total_correct / total_questions * 100) if total_questions > 0 else 0
        avg_score = sum(r.percentage for r in results) / len(results) if results else 0
        total_time = sum(r.total_time_seconds for r in results)
        best_score = max(r.percentage for r in results) if results else 0
        
        recent_results = sorted(completed_attempts, key=lambda a: a.submitted_at or a.created_at, reverse=True)[:5]
        
        improvement_data = []
        for attempt in sorted(completed_attempts, key=lambda a: a.submitted_at or a.created_at):
            result = next((r for r in results if r.attempt_id == attempt.id), None)
            if result:
                improvement_data.append({
                    "date": attempt.submitted_at.isoformat() if attempt.submitted_at else attempt.created_at.isoformat(),
                    "percentage": result.percentage,
                    "exam_title": attempt.exam.title
                })
        
        return {
            "total_exams_completed": total_exams,
            "total_questions_attempted": total_questions,
            "overall_accuracy": overall_accuracy,
            "avg_exam_score": avg_score,
            "total_exam_time": total_time,
            "best_exam_score": best_score,
            "recent_results": [
                {
                    "id": a.id,
                    "exam_title": a.exam.title,
                    "subject_name": a.exam.subject.name,
                    "date": a.submitted_at.isoformat() if a.submitted_at else a.created_at.isoformat(),
                    "total_questions": next((r.total_questions for r in results if r.attempt_id == a.id), 0),
                    "score": next((r.marks_obtained for r in results if r.attempt_id == a.id), 0),
                    "percentage": next((r.percentage for r in results if r.attempt_id == a.id), 0),
                    "accuracy": next((r.accuracy for r in results if r.attempt_id == a.id), 0),
                    "time_taken_seconds": next((r.total_time_seconds for r in results if r.attempt_id == a.id), 0)
                }
                for a in recent_results
            ],
            "performance_improvement": improvement_data
        }
    
    def get_subject_performance(self, student_id: int) -> List[Dict[str, Any]]:
        completed_attempts = self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.student_id == student_id,
                ExamAttempt.status.in_([
                    ExamAttemptStatus.SUBMITTED,
                    ExamAttemptStatus.AUTO_SUBMITTED,
                    ExamAttemptStatus.TIME_EXPIRED
                ])
            )
        ).all()
        
        attempt_ids = [a.id for a in completed_attempts]
        
        subject_stats = self.db.query(
            Subject.id,
            Subject.name,
            func.count(StudentAnswer.id).label('total_answers'),
            func.sum(
                case((StudentAnswer.is_correct == True, 1), else_=0)
            ).label('correct_answers'),
            func.sum(
                case((StudentAnswer.is_correct == False, 1), else_=0)
            ).label('incorrect_answers'),
            func.avg(QuestionTimeRecord.time_spent_seconds).label('avg_time')
        ).join(Exam, Exam.subject_id == Subject.id)\
         .join(ExamAttempt, ExamAttempt.exam_id == Exam.id)\
         .join(StudentAnswer, StudentAnswer.attempt_id == ExamAttempt.id)\
         .join(Question, Question.id == StudentAnswer.question_id)\
         .outerjoin(QuestionTimeRecord, and_(
             QuestionTimeRecord.attempt_id == ExamAttempt.id,
             QuestionTimeRecord.question_id == Question.id
         ))\
         .filter(ExamAttempt.id.in_(attempt_ids))\
         .group_by(Subject.id, Subject.name).all()
        
        return [
            {
                "subject_id": s.id,
                "subject_name": s.name,
                "total_questions": s.total_answers or 0,
                "correct_answers": s.correct_answers or 0,
                "incorrect_answers": s.incorrect_answers or 0,
                "accuracy": ((s.correct_answers or 0) / (s.total_answers or 1) * 100) if s.total_answers else 0,
                "avg_time": float(s.avg_time) if s.avg_time else 0
            }
            for s in subject_stats
        ]
    
    def get_topic_performance(self, student_id: int) -> List[Dict[str, Any]]:
        completed_attempts = self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.student_id == student_id,
                ExamAttempt.status.in_([
                    ExamAttemptStatus.SUBMITTED,
                    ExamAttemptStatus.AUTO_SUBMITTED,
                    ExamAttemptStatus.TIME_EXPIRED
                ])
            )
        ).all()
        
        attempt_ids = [a.id for a in completed_attempts]
        
        topic_stats = self.db.query(
            Topic.id,
            Topic.name,
            Subject.name.label('subject_name'),
            func.count(StudentAnswer.id).label('total_answers'),
            func.sum(
                case((StudentAnswer.is_correct == True, 1), else_=0)
            ).label('correct_answers'),
            func.sum(
                case((StudentAnswer.is_correct == False, 1), else_=0)
            ).label('incorrect_answers'),
            func.avg(QuestionTimeRecord.time_spent_seconds).label('avg_time')
        ).join(Question, Question.topic_id == Topic.id)\
         .join(Subject, Subject.id == Topic.subject_id)\
         .join(StudentAnswer, StudentAnswer.question_id == Question.id)\
         .join(ExamAttempt, ExamAttempt.id == StudentAnswer.attempt_id)\
         .outerjoin(QuestionTimeRecord, and_(
             QuestionTimeRecord.attempt_id == ExamAttempt.id,
             QuestionTimeRecord.question_id == Question.id
         ))\
         .filter(ExamAttempt.id.in_(attempt_ids))\
         .group_by(Topic.id, Topic.name, Subject.name).all()
        
        topic_performances = [
            {
                "topic_id": t.id,
                "topic_name": t.name,
                "subject_name": t.subject_name,
                "questions_attempted": t.total_answers or 0,
                "correct_answers": t.correct_answers or 0,
                "incorrect_answers": t.incorrect_answers or 0,
                "accuracy": ((t.correct_answers or 0) / (t.total_answers or 1) * 100) if t.total_answers else 0,
                "avg_time_per_question": float(t.avg_time) if t.avg_time else 0
            }
            for t in topic_stats
        ]
        
        for tp in topic_performances:
            if tp["accuracy"] >= 75 and tp["questions_attempted"] >= 3:
                tp["classification"] = "strong"
            elif tp["accuracy"] < 50 or (tp["accuracy"] < 60 and tp["incorrect_answers"] >= 2):
                tp["classification"] = "weak"
            elif tp["avg_time_per_question"] > 120:
                tp["classification"] = "time_consuming"
            else:
                tp["classification"] = "average"
        
        return topic_performances
    
    def get_exam_history(self, student_id: int, subject_id: Optional[int] = None, 
                        start_date: Optional[datetime] = None, end_date: Optional[datetime] = None,
                        page: int = 1, page_size: int = 10) -> Dict[str, Any]:
        query = self.db.query(ExamAttempt).filter(
            and_(
                ExamAttempt.student_id == student_id,
                ExamAttempt.status.in_([
                    ExamAttemptStatus.SUBMITTED,
                    ExamAttemptStatus.AUTO_SUBMITTED,
                    ExamAttemptStatus.TIME_EXPIRED
                ])
            )
        )
        
        if subject_id:
            query = query.join(Exam).filter(Exam.subject_id == subject_id)
        
        if start_date:
            query = query.filter(ExamAttempt.submitted_at >= start_date)
        
        if end_date:
            query = query.filter(ExamAttempt.submitted_at <= end_date)
        
        total = query.count()
        attempts = query.order_by(desc(ExamAttempt.submitted_at)).offset((page - 1) * page_size).limit(page_size).all()
        
        attempt_ids = [a.id for a in attempts]
        results = self.db.query(ExamResult).filter(ExamResult.attempt_id.in_(attempt_ids)).all()
        result_map = {r.attempt_id: r for r in results}
        
        items = []
        for attempt in attempts:
            result = result_map.get(attempt.id)
            items.append({
                "id": attempt.id,
                "exam_title": attempt.exam.title,
                "subject_name": attempt.exam.subject.name,
                "date": attempt.submitted_at.isoformat() if attempt.submitted_at else attempt.created_at.isoformat(),
                "total_questions": result.total_questions if result else 0,
                "score": result.marks_obtained if result else 0,
                "percentage": result.percentage if result else 0,
                "accuracy": result.accuracy if result else 0,
                "time_taken_seconds": result.total_time_seconds if result else 0
            })
        
        return {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size
        }
    
    def get_admin_stats(self) -> Dict[str, Any]:
        total_exams = self.db.query(Exam).count()
        published_exams = self.db.query(Exam).filter(Exam.availability == "published").count()
        draft_exams = self.db.query(Exam).filter(Exam.availability == "draft").count()
        total_questions = self.db.query(Question).count()
        total_attempts = self.db.query(ExamAttempt).filter(
            ExamAttempt.status.in_([
                ExamAttemptStatus.SUBMITTED,
                ExamAttemptStatus.AUTO_SUBMITTED,
                ExamAttemptStatus.TIME_EXPIRED
            ])
        ).count()
        
        recent_attempts = self.db.query(ExamAttempt).filter(
            ExamAttempt.status.in_([
                ExamAttemptStatus.SUBMITTED,
                ExamAttemptStatus.AUTO_SUBMITTED,
                ExamAttemptStatus.TIME_EXPIRED
            ])
        ).order_by(desc(ExamAttempt.submitted_at)).limit(10).all()
        
        recent_activity = [
            {
                "id": a.id,
                "student_name": a.student.full_name,
                "exam_title": a.exam.title,
                "status": a.status.value,
                "percentage": a.percentage,
                "date": a.submitted_at.isoformat() if a.submitted_at else a.created_at.isoformat()
            }
            for a in recent_attempts
        ]
        
        return {
            "total_exams": total_exams,
            "published_exams": published_exams,
            "draft_exams": draft_exams,
            "total_questions": total_questions,
            "total_attempts": total_attempts,
            "recent_activity": recent_activity
        }
    
    def get_weak_topics_for_practice(self, student_id: int, limit: int = 20) -> List[int]:
        topic_performance = self.get_topic_performance(student_id)
        weak_topics = [tp for tp in topic_performance if tp["classification"] == "weak"]
        weak_topics.sort(key=lambda x: (x["accuracy"], -x["questions_attempted"]))
        
        topic_ids = [tp["topic_id"] for tp in weak_topics[:limit]]
        
        question_ids = self.db.query(Question.id).filter(
            and_(
                Question.topic_id.in_(topic_ids),
                Question.question_type.in_(["single_select", "multiple_select"])
            )
        ).limit(limit).all()
        
        return [q.id for q in question_ids]