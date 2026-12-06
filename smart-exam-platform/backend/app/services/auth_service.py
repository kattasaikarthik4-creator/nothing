from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import and_
from app.models.models import User, UserRole, RefreshSession, PasswordResetToken
from app.schemas.schemas import UserCreate, UserLogin, Token, TokenData
from app.core.security import (
    verify_password, get_password_hash, create_access_token, 
    create_refresh_token, hash_token, generate_reset_token
)
from app.core.config import settings
import hashlib


class AuthService:
    def __init__(self, db: Session):
        self.db = db
    
    def register_student(self, user_data: UserCreate) -> User:
        existing_user = self.db.query(User).filter(User.email == user_data.email).first()
        if existing_user:
            raise ValueError("Email already registered")
        
        hashed_password = get_password_hash(user_data.password)
        user = User(
            email=user_data.email,
            full_name=user_data.full_name,
            hashed_password=hashed_password,
            role=UserRole.STUDENT
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user
    
    def authenticate_user(self, email: str, password: str) -> Optional[User]:
        user = self.db.query(User).filter(User.email == email).first()
        if not user or not user.is_active:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        return user
    
    def create_tokens(self, user: User) -> Token:
        access_token = create_access_token(
            data={"sub": user.email, "user_id": user.id, "role": user.role.value}
        )
        refresh_token = create_refresh_token(
            data={"sub": user.email, "user_id": user.id, "role": user.role.value}
        )
        
        refresh_session = RefreshSession(
            user_id=user.id,
            token_hash=hash_token(refresh_token),
            expires_at=datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        )
        self.db.add(refresh_session)
        self.db.commit()
        
        return Token(access_token=access_token, refresh_token=refresh_token)
    
    def refresh_tokens(self, refresh_token: str) -> Optional[Token]:
        token_hash = hash_token(refresh_token)
        session = self.db.query(RefreshSession).filter(
            and_(
                RefreshSession.token_hash == token_hash,
                RefreshSession.revoked == False,
                RefreshSession.expires_at > datetime.utcnow()
            )
        ).first()
        
        if not session:
            return None
        
        user = self.db.query(User).filter(User.id == session.user_id, User.is_active == True).first()
        if not user:
            return None
        
        session.revoked = True
        self.db.commit()
        
        return self.create_tokens(user)
    
    def logout(self, refresh_token: str) -> bool:
        token_hash = hash_token(refresh_token)
        session = self.db.query(RefreshSession).filter(
            RefreshSession.token_hash == token_hash
        ).first()
        
        if session:
            session.revoked = True
            self.db.commit()
            return True
        return False
    
    def request_password_reset(self, email: str) -> Optional[str]:
        user = self.db.query(User).filter(User.email == email).first()
        if not user:
            return None
        
        reset_token = generate_reset_token()
        token_hash = hashlib.sha256(reset_token.encode()).hexdigest()
        
        reset_record = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=datetime.utcnow() + timedelta(hours=1)
        )
        self.db.add(reset_record)
        self.db.commit()
        
        return reset_token
    
    def reset_password(self, token: str, new_password: str) -> bool:
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        reset_record = self.db.query(PasswordResetToken).filter(
            and_(
                PasswordResetToken.token_hash == token_hash,
                PasswordResetToken.used == False,
                PasswordResetToken.expires_at > datetime.utcnow()
            )
        ).first()
        
        if not reset_record:
            return False
        
        user = self.db.query(User).filter(User.id == reset_record.user_id).first()
        if not user:
            return False
        
        user.hashed_password = get_password_hash(new_password)
        reset_record.used = True
        self.db.commit()
        return True
    
    def change_password(self, user_id: int, current_password: str, new_password: str) -> bool:
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user or not verify_password(current_password, user.hashed_password):
            return False
        
        user.hashed_password = get_password_hash(new_password)
        self.db.commit()
        return True
    
    def update_profile(self, user_id: int, full_name: Optional[str] = None, email: Optional[str] = None) -> Optional[User]:
        user = self.db.query(User).filter(User.id == user_id).first()
        if not user:
            return None
        
        if email and email != user.email:
            existing = self.db.query(User).filter(User.email == email).first()
            if existing:
                raise ValueError("Email already in use")
            user.email = email
        
        if full_name:
            user.full_name = full_name
        
        self.db.commit()
        self.db.refresh(user)
        return user