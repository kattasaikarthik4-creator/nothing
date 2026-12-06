import sys
import os

# Add backend to path
backend_dir = os.path.join(os.path.dirname(__file__), '..', '..', 'backend')
sys.path.insert(0, backend_dir)

# Set database URL to use absolute path
os.environ['DATABASE_URL'] = f'sqlite:///{os.path.join(backend_dir, "exam_platform.db")}'

from sqlalchemy.orm import Session
from app.database.session import engine, SessionLocal, Base
from app.models.models import User, Subject, Topic, Question, QuestionOption, UserRole
from app.core.security import get_password_hash


def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    try:
        admin_user = db.query(User).filter(User.email == "admin@example.com").first()
        if not admin_user:
            admin_user = User(
                email="admin@example.com",
                full_name="Admin User",
                hashed_password=get_password_hash("admin123"),
                role=UserRole.ADMIN,
                is_active=True
            )
            db.add(admin_user)
        
        student_user = db.query(User).filter(User.email == "student@example.com").first()
        if not student_user:
            student_user = User(
                email="student@example.com",
                full_name="Test Student",
                hashed_password=get_password_hash("student123"),
                role=UserRole.STUDENT,
                is_active=True
            )
            db.add(student_user)
        
        subjects_data = [
            {"name": "Mathematics", "description": "Mathematics subject covering algebra, calculus, geometry"},
            {"name": "Physics", "description": "Physics subject covering mechanics, thermodynamics, electromagnetism"},
            {"name": "Chemistry", "description": "Chemistry subject covering organic, inorganic, physical chemistry"},
            {"name": "Biology", "description": "Biology subject covering botany, zoology, genetics"},
            {"name": "Computer Science", "description": "Computer Science subject covering programming, algorithms, data structures"}
        ]
        
        subjects = {}
        for subj_data in subjects_data:
            subject = db.query(Subject).filter(Subject.name == subj_data["name"]).first()
            if not subject:
                subject = Subject(**subj_data)
                db.add(subject)
                db.flush()
            subjects[subj_data["name"]] = subject
        
        topics_data = [
            {"name": "Algebra", "subject": "Mathematics", "description": "Algebraic expressions, equations, polynomials"},
            {"name": "Calculus", "subject": "Mathematics", "description": "Limits, derivatives, integrals"},
            {"name": "Geometry", "subject": "Mathematics", "description": "Shapes, angles, theorems"},
            {"name": "Mechanics", "subject": "Physics", "description": "Motion, forces, energy"},
            {"name": "Thermodynamics", "subject": "Physics", "description": "Heat, work, laws of thermodynamics"},
            {"name": "Electromagnetism", "subject": "Physics", "description": "Electric fields, magnetic fields, circuits"},
            {"name": "Organic Chemistry", "subject": "Chemistry", "description": "Carbon compounds, reactions"},
            {"name": "Inorganic Chemistry", "subject": "Chemistry", "description": "Periodic table, coordination compounds"},
            {"name": "Physical Chemistry", "subject": "Chemistry", "description": "Quantum chemistry, kinetics"},
            {"name": "Cell Biology", "subject": "Biology", "description": "Cell structure, division, organelles"},
            {"name": "Genetics", "subject": "Biology", "description": "DNA, inheritance, mutations"},
            {"name": "Ecology", "subject": "Biology", "description": "Ecosystems, populations, environment"},
            {"name": "Programming", "subject": "Computer Science", "description": "Python, Java, C++, algorithms"},
            {"name": "Data Structures", "subject": "Computer Science", "description": "Arrays, lists, trees, graphs"},
            {"name": "Databases", "subject": "Computer Science", "description": "SQL, NoSQL, normalization"}
        ]
        
        topics = {}
        for topic_data in topics_data:
            subject = subjects[topic_data["subject"]]
            topic = db.query(Topic).filter(
                Topic.name == topic_data["name"],
                Topic.subject_id == subject.id
            ).first()
            if not topic:
                topic = Topic(
                    name=topic_data["name"],
                    subject_id=subject.id,
                    description=topic_data["description"]
                )
                db.add(topic)
                db.flush()
            topics[f"{topic_data['subject']}_{topic_data['name']}"] = topic
        
        questions_data = [
            {
                "question_text": "What is the derivative of x^2?",
                "question_type": "single_select",
                "explanation": "Using power rule: d/dx(x^n) = n*x^(n-1), so d/dx(x^2) = 2x",
                "subject": "Mathematics",
                "topic": "Calculus",
                "difficulty": "easy",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "x", "is_correct": False},
                    {"option_text": "2x", "is_correct": True},
                    {"option_text": "x^2", "is_correct": False},
                    {"option_text": "2", "is_correct": False}
                ]
            },
            {
                "question_text": "Which of the following are prime numbers?",
                "question_type": "multiple_select",
                "explanation": "Prime numbers are divisible only by 1 and themselves. 2, 3, 5, 7 are prime.",
                "subject": "Mathematics",
                "topic": "Algebra",
                "difficulty": "easy",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "2", "is_correct": True},
                    {"option_text": "4", "is_correct": False},
                    {"option_text": "7", "is_correct": True},
                    {"option_text": "9", "is_correct": False},
                    {"option_text": "11", "is_correct": True}
                ]
            },
            {
                "question_text": "What is Newton's second law of motion?",
                "question_type": "single_select",
                "explanation": "F = ma (Force equals mass times acceleration)",
                "subject": "Physics",
                "topic": "Mechanics",
                "difficulty": "easy",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "F = mv", "is_correct": False},
                    {"option_text": "F = ma", "is_correct": True},
                    {"option_text": "F = mg", "is_correct": False},
                    {"option_text": "F = kx", "is_correct": False}
                ]
            },
            {
                "question_text": "Which of the following are noble gases?",
                "question_type": "multiple_select",
                "explanation": "Noble gases are in Group 18: Helium, Neon, Argon, Krypton, Xenon, Radon",
                "subject": "Chemistry",
                "topic": "Inorganic Chemistry",
                "difficulty": "medium",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "Helium", "is_correct": True},
                    {"option_text": "Oxygen", "is_correct": False},
                    {"option_text": "Neon", "is_correct": True},
                    {"option_text": "Nitrogen", "is_correct": False},
                    {"option_text": "Argon", "is_correct": True}
                ]
            },
            {
                "question_text": "What is the powerhouse of the cell?",
                "question_type": "single_select",
                "explanation": "Mitochondria produces ATP through cellular respiration",
                "subject": "Biology",
                "topic": "Cell Biology",
                "difficulty": "easy",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "Nucleus", "is_correct": False},
                    {"option_text": "Mitochondria", "is_correct": True},
                    {"option_text": "Ribosome", "is_correct": False},
                    {"option_text": "Golgi apparatus", "is_correct": False}
                ]
            },
            {
                "question_text": "Which data structure uses LIFO (Last In First Out)?",
                "question_type": "single_select",
                "explanation": "Stack follows LIFO principle - the last element added is the first one removed",
                "subject": "Computer Science",
                "topic": "Data Structures",
                "difficulty": "easy",
                "marks": 4.0,
                "negative_marks": 1.0,
                "options": [
                    {"option_text": "Queue", "is_correct": False},
                    {"option_text": "Stack", "is_correct": True},
                    {"option_text": "Array", "is_correct": False},
                    {"option_text": "Linked List", "is_correct": False}
                ]
            }
        ]
        
        for q_data in questions_data:
            existing = db.query(Question).filter(Question.question_text == q_data["question_text"]).first()
            if existing:
                continue
            
            subject = subjects[q_data["subject"]]
            topic = topics.get(f"{q_data['subject']}_{q_data['topic']}")
            
            question = Question(
                question_text=q_data["question_text"],
                question_type=q_data["question_type"],
                explanation=q_data["explanation"],
                subject_id=subject.id,
                topic_id=topic.id if topic else None,
                difficulty=q_data["difficulty"],
                marks=q_data["marks"],
                negative_marks=q_data["negative_marks"],
                created_by=admin_user.id
            )
            db.add(question)
            db.flush()
            
            for idx, opt_data in enumerate(q_data["options"]):
                option = QuestionOption(
                    question_id=question.id,
                    option_text=opt_data["option_text"],
                    is_correct=opt_data["is_correct"],
                    option_order=idx
                )
                db.add(option)
        
        db.commit()
        print("Database seeded successfully!")
        
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()