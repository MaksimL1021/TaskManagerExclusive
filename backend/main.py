from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime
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

class NoteDB(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class NoteCreate(BaseModel):
    title: str
    content: str = ""

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None

class NoteResponse(BaseModel):
    id: int
    title: str
    content: str
    created_at: datetime
    updated_at: datetime
    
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

@app.get("/notes", response_model=List[NoteResponse])
def get_notes():
    db = SessionLocal()
    try:
        notes = db.query(NoteDB).order_by(NoteDB.updated_at.desc()).all()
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
        db_note = NoteDB(title=note.title, content=note.content)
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
        
        db_note.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(db_note)
        return db_note
    finally:
        db.close()

@app.delete("/notes/{note_id}", status_code=204)
def delete_note(note_id: int):
    db = SessionLocal()
    try:
        db_note = db.query(NoteDB).filter(NoteDB.id == note_id).first()
        if not db_note:
            raise HTTPException(status_code=404, detail="Note not found")
        
        db.delete(db_note)
        db.commit()
        return None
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
