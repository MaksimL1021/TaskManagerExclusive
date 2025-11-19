from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime, Boolean
from sqlalchemy.orm import declarative_base, sessionmaker
from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional
from contextlib import asynccontextmanager
import uvicorn
import os
import signal
import sys

DATABASE_URL = "sqlite:///./notes.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class CategoryDB(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    is_favorite = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class NoteDB(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False, default="")
    category_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_deleted = Column(Boolean, default=False)
    sort_order = Column(Integer, default=0)

class CategoryCreate(BaseModel):
    name: str

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    is_favorite: Optional[bool] = None

class CategoryResponse(BaseModel):
    id: int
    name: str
    is_favorite: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class NoteCreate(BaseModel):
    title: str
    content: str = ""
    category_id: Optional[int] = None

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    category_id: Optional[int] = None

class NoteResponse(BaseModel):
    id: int
    title: str
    content: str
    category_id: Optional[int]
    created_at: datetime
    updated_at: datetime
    is_deleted: bool
    sort_order: int
    
    class Config:
        from_attributes = True

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Application starting...")
    yield
    print("Application shutting down...")

app = FastAPI(title="Notes API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

@app.get("/")
def read_root():
    return {"message": "Notes API is running"}

# Category endpoints
@app.get("/categories", response_model=List[CategoryResponse])
def get_categories():
    db = SessionLocal()
    try:
        categories = db.query(CategoryDB).order_by(CategoryDB.created_at.asc()).all()
        return categories
    finally:
        db.close()

@app.post("/categories", response_model=CategoryResponse, status_code=201)
def create_category(category: CategoryCreate):
    db = SessionLocal()
    try:
        db_category = CategoryDB(name=category.name)
        db.add(db_category)
        db.commit()
        db.refresh(db_category)
        return db_category
    finally:
        db.close()

@app.put("/categories/{category_id}", response_model=CategoryResponse)
def update_category(category_id: int, category: CategoryUpdate):
    db = SessionLocal()
    try:
        db_category = db.query(CategoryDB).filter(CategoryDB.id == category_id).first()
        if not db_category:
            raise HTTPException(status_code=404, detail="Category not found")
        
        if category.name is not None:
            db_category.name = category.name
        if category.is_favorite is not None:
            db_category.is_favorite = category.is_favorite
        
        db.commit()
        db.refresh(db_category)
        return db_category
    finally:
        db.close()

@app.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: int):
    db = SessionLocal()
    try:
        db_category = db.query(CategoryDB).filter(CategoryDB.id == category_id).first()
        if not db_category:
            raise HTTPException(status_code=404, detail="Category not found")
        
        # Remove category from all notes
        db.query(NoteDB).filter(NoteDB.category_id == category_id).update({"category_id": None})
        
        db.delete(db_category)
        db.commit()
        return None
    finally:
        db.close()

@app.get("/notes/trash", response_model=List[NoteResponse])
def get_trash():
    db = SessionLocal()
    try:
        notes = db.query(NoteDB).filter(NoteDB.is_deleted == True).order_by(NoteDB.updated_at.desc()).all()
        return notes
    finally:
        db.close()

@app.get("/notes", response_model=List[NoteResponse])
def get_notes(include_deleted: bool = False, search: Optional[str] = None, category_id: Optional[int] = None):
    db = SessionLocal()
    try:
        query = db.query(NoteDB)
        if not include_deleted:
            query = query.filter(NoteDB.is_deleted == False)
        if search:
            query = query.filter(
                (NoteDB.title.contains(search)) | (NoteDB.content.contains(search))
            )
        if category_id is not None:
            query = query.filter(NoteDB.category_id == category_id)
        notes = query.order_by(NoteDB.sort_order.desc(), NoteDB.updated_at.desc()).all()
        return notes
    finally:
        db.close()

@app.get("/notes/{note_id}", response_model=NoteResponse)
def get_note(note_id: int):
    db = SessionLocal()
    try:
        note = db.query(NoteDB).filter(NoteDB.id == note_id).first()
        if not note:
            raise HTTPException(status_code=404, detail="Note not found")
        return note
    finally:
        db.close()

@app.post("/notes", response_model=NoteResponse, status_code=201)
def create_note(note: NoteCreate):
    db = SessionLocal()
    try:
        db_note = NoteDB(title=note.title, content=note.content, category_id=note.category_id)
        db.add(db_note)
        db.commit()
        db.refresh(db_note)
        return db_note
    finally:
        db.close()

@app.put("/notes/{note_id}", response_model=NoteResponse)
def update_note(note_id: int, note: NoteUpdate):
    db = SessionLocal()
    try:
        db_note = db.query(NoteDB).filter(NoteDB.id == note_id).first()
        if not db_note:
            raise HTTPException(status_code=404, detail="Note not found")
        
        if note.title is not None:
            db_note.title = note.title
        if note.content is not None:
            db_note.content = note.content
        if note.category_id is not None:
            db_note.category_id = note.category_id
        
        db_note.updated_at = datetime.now(datetime.UTC) if hasattr(datetime, 'UTC') else datetime.utcnow()
        db.commit()
        db.refresh(db_note)
        return db_note
    finally:
        db.close()

@app.delete("/notes/{note_id}", status_code=204)
def delete_note(note_id: int, permanent: bool = False):
    db = SessionLocal()
    try:
        db_note = db.query(NoteDB).filter(NoteDB.id == note_id).first()
        if not db_note:
            raise HTTPException(status_code=404, detail="Note not found")
        
        if permanent:
            db.delete(db_note)
        else:
            db_note.is_deleted = True
            db_note.updated_at = datetime.now(datetime.UTC) if hasattr(datetime, 'UTC') else datetime.utcnow()
        
        db.commit()
        return None
    finally:
        db.close()

@app.post("/notes/{note_id}/restore", response_model=NoteResponse)
def restore_note(note_id: int):
    db = SessionLocal()
    try:
        db_note = db.query(NoteDB).filter(NoteDB.id == note_id).first()
        if not db_note:
            raise HTTPException(status_code=404, detail="Note not found")
        
        db_note.is_deleted = False
        db_note.updated_at = datetime.now(datetime.UTC) if hasattr(datetime, 'UTC') else datetime.utcnow()
        db.commit()
        db.refresh(db_note)
        return db_note
    finally:
        db.close()

@app.post("/notes/reorder")
def reorder_notes(note_orders: List[dict]):
    db = SessionLocal()
    try:
        for item in note_orders:
            db_note = db.query(NoteDB).filter(NoteDB.id == item["id"]).first()
            if db_note:
                db_note.sort_order = item["order"]
        db.commit()
        return {"message": "Notes reordered successfully"}
    finally:
        db.close()

if __name__ == "__main__":
    port = int(os.getenv("NOTE_BACKEND_PORT", 5174))
    
    def signal_handler(sig, frame):
        print("\nStopping server...")
        sys.exit(0)
    
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    print(f"Starting Notes API on http://127.0.0.1:{port}")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
