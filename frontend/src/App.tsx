import { useState, useEffect } from 'react'
import './App.css'
import { api } from './api'
import type { Note } from './api'

function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedNote, setSelectedNote] = useState<Note | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isNewNote, setIsNewNote] = useState(false)

  useEffect(() => {
    loadNotes()
  }, [])

  const loadNotes = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await api.getNotes()
      setNotes(data)
    } catch (err) {
      setError('Ошибка загрузки заметок. Проверьте подключение к backend.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const selectNote = (note: Note) => {
    setSelectedNote(note)
    setTitle(note.title)
    setContent(note.content)
    setIsNewNote(false)
  }

  const handleNewNote = () => {
    setSelectedNote(null)
    setTitle('')
    setContent('')
    setIsNewNote(true)
  }

  const handleSave = async () => {
    try {
      if (isNewNote) {
        await api.createNote({ title, content })
        await loadNotes()
        setSelectedNote(null)
        setTitle('')
        setContent('')
        setIsNewNote(false)
      } else if (selectedNote) {
        const updated = await api.updateNote(selectedNote.id, { title, content })
        await loadNotes()
        selectNote(updated)
      }
    } catch (err) {
      setError('Ошибка сохранения заметки')
      console.error(err)
    }
  }

  const handleDelete = async () => {
    if (!selectedNote) return
    
    if (confirm('Удалить эту заметку?')) {
      try {
        await api.deleteNote(selectedNote.id)
        await loadNotes()
        setSelectedNote(null)
        setTitle('')
        setContent('')
        setIsNewNote(false)
      } catch (err) {
        setError('Ошибка удаления заметки')
        console.error(err)
      }
    }
  }

  if (loading) {
    return (
      <div className="loading">
        Загрузка...
      </div>
    )
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1>Заметки</h1>
          <button className="new-note-btn" onClick={handleNewNote}>
            +
          </button>
        </div>
        <div className="notes-list">
          {notes.length === 0 && (
            <div className="empty-state">
              Нет заметок.<br />Создайте первую!
            </div>
          )}
          {notes.map((note) => (
            <button
              key={note.id}
              className={`note-item ${selectedNote?.id === note.id ? 'active' : ''}`}
              onClick={() => selectNote(note)}
            >
              <span className="note-item-title">{note.title || 'Без названия'}</span>
              <span className="note-item-preview">
                {note.content.substring(0, 50) || 'Пустая заметка'}
              </span>
              <span className="note-item-date">
                {new Date(note.updated_at).toLocaleString('ru-RU', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <main className="editor">
        <div className="editor-header">
          <h2>{isNewNote ? 'Новая заметка' : 'Редактирование'}</h2>
          <div className="editor-actions">
            {selectedNote && !isNewNote && (
              <button className="btn btn-danger" onClick={handleDelete}>
                Удалить
              </button>
            )}
            <button 
              className="btn btn-primary" 
              onClick={handleSave}
              disabled={!title.trim() || (!isNewNote && !selectedNote)}
            >
              {isNewNote ? 'Создать' : 'Сохранить'}
            </button>
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        {(isNewNote || selectedNote) ? (
          <div className="editor-content">
            <div className="form-group">
              <label>Название</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Введите название заметки..."
              />
            </div>
            <div className="form-group">
              <label>Содержание</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Начните писать..."
              />
            </div>
          </div>
        ) : (
          <div className="empty-state" style={{ paddingTop: '100px' }}>
            Выберите заметку или создайте новую
          </div>
        )}
      </main>
    </div>
  )
}

export default App
