import { useState, useEffect, useRef, useCallback } from 'react'
import './App.css'
import { api } from './api'
import type { Note, Category } from './api'

function App() {
  const [notes, setNotes] = useState<Note[]>([])
  const [selectedNote, setSelectedNote] = useState<Note | null>(null)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isNewNote, setIsNewNote] = useState(false)
  const [showToolbar, setShowToolbar] = useState(true)
  const [wordCount, setWordCount] = useState(0)
  const [charCount, setCharCount] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [showTrash, setShowTrash] = useState(false)
  const [trashNotes, setTrashNotes] = useState<Note[]>([])
  const [draggedNote, setDraggedNote] = useState<Note | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [showCategoryInput, setShowCategoryInput] = useState(false)
  const [dragOverCategoryId, setDragOverCategoryId] = useState<number | null | 'all'>(null)
  const contentEditableRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadNotes()
    loadCategories()
  }, [])

  const loadNotes = async (search?: string, categoryId?: number | null) => {
    try {
      if (loading && notes.length > 0) return
      setLoading(notes.length === 0)
      setError(null)
      const data = await api.getNotes(search, categoryId)
      setNotes(data)
    } catch (err) {
      setError('Ошибка загрузки заметок. Проверьте подключение к backend.')
      console.error(err)
      setTimeout(() => setError(null), 3000)
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async () => {
    try {
      const data = await api.getCategories()
      setCategories(data)
    } catch (err) {
      console.error(err)
    }
  }

  const loadTrash = async () => {
    try {
      const data = await api.getTrash()
      setTrashNotes(data)
    } catch (err) {
      console.error(err)
    }
  }

  const selectNote = (note: Note) => {
    setSelectedNote(note)
    setTitle(note.title)
    setIsNewNote(false)
    if (contentEditableRef.current) {
      contentEditableRef.current.innerHTML = note.content || ''
    }
  }

  const handleNewNote = () => {
    setSelectedNote(null)
    setTitle('')
    setIsNewNote(true)
    setWordCount(0)
    setCharCount(0)
    if (contentEditableRef.current) {
      contentEditableRef.current.innerHTML = ''
    }
  }

  const updateWordCount = (html: string) => {
    const text = html.replace(/<[^>]*>/g, '').trim()
    const words = text.split(/\s+/).filter(w => w.length > 0)
    setWordCount(words.length)
    setCharCount(text.length)
  }

  const applyFormat = (command: string, value?: string) => {
    document.execCommand(command, false, value)
    contentEditableRef.current?.focus()
  }

  const handleSave = async () => {
    try {
      setError(null)
      let htmlContent = contentEditableRef.current?.innerHTML || ''
      // Удаляем &nbsp; при сохранении
      htmlContent = htmlContent.replace(/&nbsp;/g, ' ')
      if (isNewNote) {
        await api.createNote({ 
          title, 
          content: htmlContent,
          category_id: selectedCategoryId 
        })
        const updatedNotes = await api.getNotes(searchQuery || undefined, selectedCategoryId)
        setNotes(updatedNotes)
        setSelectedNote(null)
        setTitle('')
        setIsNewNote(false)
        if (contentEditableRef.current) {
          contentEditableRef.current.innerHTML = ''
        }
      } else if (selectedNote) {
        const updated = await api.updateNote(selectedNote.id, { 
          title, 
          content: htmlContent,
          category_id: selectedCategoryId 
        })
        setNotes(prevNotes => 
          prevNotes.map(n => n.id === updated.id ? updated : n)
        )
        setSelectedNote(updated)
      }
    } catch (err) {
      setError('Ошибка сохранения заметки')
      console.error(err)
      setTimeout(() => setError(null), 3000)
    }
  }

  const handleDelete = async () => {
    if (!selectedNote) return
    try {
      setError(null)
      await api.deleteNote(selectedNote.id, false)
      setNotes(prevNotes => prevNotes.filter(n => n.id !== selectedNote.id))
      const trashData = await api.getTrash()
      setTrashNotes(trashData)
      setSelectedNote(null)
      setTitle('')
      setIsNewNote(false)
      if (contentEditableRef.current) {
        contentEditableRef.current.innerHTML = ''
      }
    } catch (err) {
      setError('Ошибка удаления заметки')
      console.error(err)
      setTimeout(() => setError(null), 3000)
    }
  }

  const handlePermanentDelete = async (noteId: number) => {
    if (!window.confirm('Удалить навсегда? Это действие необратимо!')) return
    try {
      await api.deleteNote(noteId, true)
      setTrashNotes(prevTrash => prevTrash.filter(n => n.id !== noteId))
    } catch (err) {
      console.error(err)
    }
  }

  const handleRestore = async (noteId: number) => {
    try {
      const restored = await api.restoreNote(noteId)
      setTrashNotes(prevTrash => prevTrash.filter(n => n.id !== noteId))
      setNotes(prevNotes => [restored, ...prevNotes])
    } catch (err) {
      console.error(err)
    }
  }

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query)
  }, [])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery !== undefined) {
        loadNotes(searchQuery || undefined, selectedCategoryId)
      }
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchQuery])

  useEffect(() => {
    loadNotes(searchQuery || undefined, selectedCategoryId)
  }, [selectedCategoryId])

  const handleDragStart = (note: Note) => {
    setDraggedNote(note)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = async (targetNote: Note) => {
    if (!draggedNote || draggedNote.id === targetNote.id) return
    
    const newNotes = [...notes]
    const draggedIndex = newNotes.findIndex(n => n.id === draggedNote.id)
    const targetIndex = newNotes.findIndex(n => n.id === targetNote.id)
    
    newNotes.splice(draggedIndex, 1)
    newNotes.splice(targetIndex, 0, draggedNote)
    
    const reordered = newNotes.map((note, index) => ({
      id: note.id,
      order: newNotes.length - index
    }))
    
    setNotes(newNotes)
    setDraggedNote(null)
    
    try {
      await api.reorderNotes(reordered)
    } catch (err) {
      console.error(err)
      const freshNotes = await api.getNotes(searchQuery || undefined, selectedCategoryId)
      setNotes(freshNotes)
    }
  }

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return
    try {
      const newCategory = await api.createCategory({ name: newCategoryName })
      setCategories(prev => [...prev, newCategory])
      setNewCategoryName('')
      setShowCategoryInput(false)
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteCategory = async (categoryId: number) => {
    if (!window.confirm('Удалить раздел? Заметки останутся без раздела.')) return
    try {
      await api.deleteCategory(categoryId)
      setCategories(prev => prev.filter(c => c.id !== categoryId))
      if (selectedCategoryId === categoryId) {
        setSelectedCategoryId(null)
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleToggleFavorite = async (category: Category) => {
    try {
      const updated = await api.updateCategory(category.id, { is_favorite: !category.is_favorite })
      setCategories(prev => prev.map(c => c.id === category.id ? updated : c))
    } catch (err) {
      console.error(err)
    }
  }

  const handleSelectCategory = (categoryId: number | null) => {
    setSelectedCategoryId(categoryId)
    setShowTrash(false)
  }

  const handleCategoryDragOver = (e: React.DragEvent, categoryId: number | null | 'all') => {
    e.preventDefault()
    setDragOverCategoryId(categoryId)
  }

  const handleCategoryDragLeave = () => {
    setDragOverCategoryId(null)
  }

  const handleDropNoteOnCategory = async (categoryId: number | null) => {
    if (!draggedNote) return
    
    setDragOverCategoryId(null)
    
    try {
      const updated = await api.updateNote(draggedNote.id, { category_id: categoryId })
      setNotes(prevNotes => 
        prevNotes.map(n => n.id === updated.id ? updated : n)
      )
      setDraggedNote(null)
      
      // Обновляем список заметок если мы в режиме фильтра по категории
      if (selectedCategoryId !== null) {
        const updatedNotes = await api.getNotes(searchQuery || undefined, selectedCategoryId)
        setNotes(updatedNotes)
      }
    } catch (err) {
      console.error(err)
      setDraggedNote(null)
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
          <button className="new-note-btn" onClick={handleNewNote} title="Новая заметка">
            +
          </button>
        </div>
        
        <div className="categories-section">
          <div className="categories-header">
            <h3>Разделы</h3>
            <button 
              className="add-category-btn"
              onClick={() => setShowCategoryInput(!showCategoryInput)}
              title="Добавить раздел"
            >
              +
            </button>
          </div>
          
          {showCategoryInput && (
            <div className="category-input-container">
              <input
                type="text"
                className="category-input"
                placeholder="Название раздела..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateCategory()
                  if (e.key === 'Escape') {
                    setShowCategoryInput(false)
                    setNewCategoryName('')
                  }
                }}
                autoFocus
              />
              <button className="create-category-btn" onClick={handleCreateCategory}>
                ✓
              </button>
            </div>
          )}
          
          <div className="categories-list">
            <div 
              className={`category-item ${selectedCategoryId === null && !showTrash ? 'active' : ''} ${dragOverCategoryId === 'all' ? 'drag-over' : ''}`}
              onClick={() => handleSelectCategory(null)}
              onDragOver={(e) => handleCategoryDragOver(e, 'all')}
              onDragLeave={handleCategoryDragLeave}
              onDrop={() => handleDropNoteOnCategory(null)}
            >
              <span className="category-name">📝 Все заметки</span>
            </div>
            
            {categories.filter(c => c.is_favorite).map(category => (
              <div
                key={category.id}
                className={`category-item ${selectedCategoryId === category.id ? 'active' : ''} ${dragOverCategoryId === category.id ? 'drag-over' : ''}`}
                onClick={() => handleSelectCategory(category.id)}
                onDragOver={(e) => handleCategoryDragOver(e, category.id)}
                onDragLeave={handleCategoryDragLeave}
                onDrop={() => handleDropNoteOnCategory(category.id)}
              >
                <span className="category-name">⭐ {category.name}</span>
                <div className="category-actions">
                  <button
                    className="favorite-btn active"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleToggleFavorite(category)
                    }}
                    title="Убрать из избранного"
                  >
                    ★
                  </button>
                  <button
                    className="delete-category-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeleteCategory(category.id)
                    }}
                    title="Удалить раздел"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
            
            {categories.filter(c => !c.is_favorite).map(category => (
              <div
                key={category.id}
                className={`category-item ${selectedCategoryId === category.id ? 'active' : ''} ${dragOverCategoryId === category.id ? 'drag-over' : ''}`}
                onClick={() => handleSelectCategory(category.id)}
                onDragOver={(e) => handleCategoryDragOver(e, category.id)}
                onDragLeave={handleCategoryDragLeave}
                onDrop={() => handleDropNoteOnCategory(category.id)}
              >
                <span className="category-name">📁 {category.name}</span>
                <div className="category-actions">
                  <button
                    className="favorite-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleToggleFavorite(category)
                    }}
                    title="Добавить в избранное"
                  >
                    ☆
                  </button>
                  <button
                    className="delete-category-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeleteCategory(category.id)
                    }}
                    title="Удалить раздел"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="sidebar-controls">
          <input
            type="text"
            className="search-input"
            placeholder="Поиск..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
          />
          <button 
            className={`trash-btn ${showTrash ? 'active' : ''}`}
            onClick={async () => {
              const newShowTrash = !showTrash
              setShowTrash(newShowTrash)
              if (newShowTrash) {
                await loadTrash()
              }
            }}
            title="Корзина"
          >
            🗑️
          </button>
        </div>
        <div className="notes-list">
          {!showTrash ? (
            <>
              {notes.length === 0 && (
                <div className="empty-state">
                  {searchQuery ? 'Ничего не найдено' : 'Нет заметок.\nСоздайте первую!'}
                </div>
              )}
              {notes.map((note) => (
                <div
                  key={note.id}
                  className={`note-item ${selectedNote?.id === note.id ? 'active' : ''}`}
                  draggable
                  onDragStart={() => handleDragStart(note)}
                  onDragOver={handleDragOver}
                  onDrop={() => handleDrop(note)}
                  onClick={() => selectNote(note)}
                >
                  <span className="note-item-title">{note.title || 'Без названия'}</span>
                  <span className="note-item-preview">
                    {note.content.replace(/<[^>]*>/g, '').substring(0, 50) || 'Пустая заметка'}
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
                </div>
              ))}
            </>
          ) : (
            <>
              {trashNotes.length === 0 && (
                <div className="empty-state">
                  Корзина пуста
                </div>
              )}
              {trashNotes.map((note) => (
                <div key={note.id} className="trash-item">
                  <div className="trash-item-content">
                    <span className="note-item-title">{note.title || 'Без названия'}</span>
                    <span className="note-item-date">
                      {new Date(note.updated_at).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <div className="trash-item-actions">
                    <button 
                      className="restore-btn"
                      onClick={() => handleRestore(note.id)}
                      title="Восстановить"
                    >
                      ↶
                    </button>
                    <button 
                      className="permanent-delete-btn"
                      onClick={() => handlePermanentDelete(note.id)}
                      title="Удалить навсегда"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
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
              <div className="editor-controls">
                <label>Содержание</label>
                <button 
                  type="button"
                  className="toggle-toolbar-btn"
                  onClick={() => setShowToolbar(!showToolbar)}
                  title={showToolbar ? "Скрыть панель" : "Показать панель"}
                >
                  {showToolbar ? '▼' : '▶'}
                </button>
              </div>
              {showToolbar && (
                <div className="formatting-toolbar">
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('undo')}
                    title="Отменить (Ctrl+Z)"
                  >
                    ↶
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('redo')}
                    title="Повторить (Ctrl+Y)"
                  >
                    ↷
                  </button>
                  <div className="toolbar-separator"></div>
                  <select 
                    className="heading-select"
                    onChange={(e) => {
                      if (e.target.value) {
                        applyFormat('formatBlock', e.target.value)
                        e.target.value = ''
                      }
                    }}
                    title="Заголовки"
                  >
                    <option value="">Стиль</option>
                    <option value="h1">Заголовок 1</option>
                    <option value="h2">Заголовок 2</option>
                    <option value="h3">Заголовок 3</option>
                    <option value="p">Обычный текст</option>
                  </select>
                  <div className="toolbar-separator"></div>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('bold')}
                    title="Жирный (Ctrl+B)"
                  >
                    <strong>Ж</strong>
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('italic')}
                    title="Курсив (Ctrl+I)"
                  >
                    <em>К</em>
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('underline')}
                    title="Подчеркнутый (Ctrl+U)"
                  >
                    <u>Ч</u>
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('strikeThrough')}
                    title="Зачеркнутый"
                  >
                    <s>З</s>
                  </button>
                  <div className="toolbar-separator"></div>
                  <div className="color-palette-container">
                    <div className="color-palette" title="Цвет текста">
                      <button 
                        type="button"
                        className="color-box default-color"
                        onClick={() => {
                          applyFormat('removeFormat')
                          const selection = window.getSelection()
                          if (selection && selection.rangeCount > 0) {
                            const range = selection.getRangeAt(0)
                            range.collapse(false)
                            const textNode = document.createTextNode('\u200B')
                            range.insertNode(textNode)
                            range.setStartAfter(textNode)
                            range.collapse(true)
                            selection.removeAllRanges()
                            selection.addRange(range)
                          }
                        }}
                        title="Обычный цвет (Esc для сброса)"
                      >
                        A
                      </button>
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#000000'}}
                        onClick={() => applyFormat('foreColor', '#000000')}
                        title="Черный"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#FF0000'}}
                        onClick={() => applyFormat('foreColor', '#FF0000')}
                        title="Красный"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#0000FF'}}
                        onClick={() => applyFormat('foreColor', '#0000FF')}
                        title="Синий"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#00AA00'}}
                        onClick={() => applyFormat('foreColor', '#00AA00')}
                        title="Зеленый"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#FFAA00'}}
                        onClick={() => applyFormat('foreColor', '#FFAA00')}
                        title="Оранжевый"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#800080'}}
                        onClick={() => applyFormat('foreColor', '#800080')}
                        title="Фиолетовый"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#FF69B4'}}
                        onClick={() => applyFormat('foreColor', '#FF69B4')}
                        title="Розовый"
                      />
                      <button 
                        type="button"
                        className="color-box"
                        style={{backgroundColor: '#808080'}}
                        onClick={() => applyFormat('foreColor', '#808080')}
                        title="Серый"
                      />
                    </div>
                  </div>
                  <div className="toolbar-separator"></div>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('justifyLeft')}
                    title="По левому краю"
                  >
                    ≡
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('justifyCenter')}
                    title="По центру"
                  >
                    ≣
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('justifyRight')}
                    title="По правому краю"
                  >
                    ≡
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('justifyFull')}
                    title="По ширине"
                  >
                    ≣
                  </button>
                  <div className="toolbar-separator"></div>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('insertUnorderedList')}
                    title="Маркированный список"
                  >
                    • Список
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('insertOrderedList')}
                    title="Нумерованный список"
                  >
                    1. Список
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('indent')}
                    title="Увеличить отступ"
                  >
                    →
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('outdent')}
                    title="Уменьшить отступ"
                  >
                    ←
                  </button>
                  <div className="toolbar-separator"></div>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => {
                      const url = prompt('Введите URL:')
                      if (url) applyFormat('createLink', url)
                    }}
                    title="Вставить ссылку"
                  >
                    🔗
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => applyFormat('insertHorizontalRule')}
                    title="Горизонтальная линия"
                  >
                    ―
                  </button>
                  <button 
                    type="button"
                    className="format-btn"
                    onClick={() => {
                      applyFormat('removeFormat')
                      const selection = window.getSelection()
                      if (selection && selection.rangeCount > 0) {
                        const range = selection.getRangeAt(0)
                        range.collapse(false)
                      }
                    }}
                    title="Очистить форматирование (Esc)"
                  >
                    ✕
                  </button>
                  <div className="toolbar-separator"></div>
                  <select 
                    className="font-select"
                    onChange={(e) => {
                      if (e.target.value) {
                        applyFormat('fontName', e.target.value)
                        e.target.value = ''
                      }
                    }}
                    title="Шрифт"
                  >
                    <option value="">Шрифт</option>
                    <option value="Arial">Arial</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Verdana">Verdana</option>
                    <option value="Comic Sans MS">Comic Sans MS</option>
                    <option value="Impact">Impact</option>
                    <option value="Trebuchet MS">Trebuchet MS</option>
                  </select>
                  <select 
                    className="size-select"
                    onChange={(e) => {
                      if (e.target.value) {
                        document.execCommand('fontSize', false, '7')
                        const fontElements = document.querySelectorAll('font[size="7"]')
                        fontElements.forEach(element => {
                          const span = document.createElement('span')
                          span.style.fontSize = e.target.value + 'px'
                          span.innerHTML = element.innerHTML
                          element.parentNode?.replaceChild(span, element)
                        })
                        e.target.value = ''
                      }
                    }}
                    title="Размер шрифта"
                  >
                    <option value="">Размер</option>
                    <option value="12">12</option>
                    <option value="14">14</option>
                    <option value="16">16</option>
                    <option value="18">18</option>
                    <option value="20">20</option>
                    <option value="24">24</option>
                    <option value="28">28</option>
                    <option value="32">32</option>
                  </select>
                </div>
              )}
              <div
                ref={contentEditableRef}
                contentEditable
                className="content-editor"
                onInput={(e) => {
                  const html = e.currentTarget.innerHTML
                  updateWordCount(html)
                }}
                onKeyDown={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    if (e.key === 'b') {
                      e.preventDefault()
                      applyFormat('bold')
                    } else if (e.key === 'i') {
                      e.preventDefault()
                      applyFormat('italic')
                    } else if (e.key === 'u') {
                      e.preventDefault()
                      applyFormat('underline')
                    } else if (e.key === 'z') {
                      e.preventDefault()
                      applyFormat('undo')
                    } else if (e.key === 'y') {
                      e.preventDefault()
                      applyFormat('redo')
                    } else if (e.key === '\\') {
                      e.preventDefault()
                      applyFormat('removeFormat')
                    }
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    const selection = window.getSelection()
                    if (selection && selection.rangeCount > 0) {
                      const range = selection.getRangeAt(0)
                      range.collapse(false)
                      const textNode = document.createTextNode('\u200B')
                      range.insertNode(textNode)
                      range.setStartAfter(textNode)
                      range.collapse(true)
                      selection.removeAllRanges()
                      selection.addRange(range)
                    }
                  }
                }}
                suppressContentEditableWarning
              ></div>
              <div className="editor-footer">
                <span className="word-count">Слов: {wordCount} | Символов: {charCount}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state-editor">
            <h2>Выберите заметку</h2>
            <p>Выберите существующую заметку из списка слева или создайте новую, нажав на кнопку "+"</p>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
