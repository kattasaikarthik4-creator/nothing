#!/usr/bin/env python
"""Database initialization script."""
import os
import sys

# Add backend to path
backend_dir = os.path.join(os.path.dirname(__file__), '..', 'backend')
sys.path.insert(0, backend_dir)

# Add database to path
db_dir = os.path.join(os.path.dirname(__file__))
sys.path.insert(0, db_dir)

from app.database.session import engine, Base
from app.models.models import *
from app.core.security import get_password_hash


def init_database():
    """Create all tables and seed initial data."""
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully!")
    
    # Run seed
    from seed.seed import seed_database
    seed_database()
    print("Database seeded successfully!")


if __name__ == "__main__":
    init_database()