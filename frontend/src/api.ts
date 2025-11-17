declare global {
  interface Window {
    electronAPI?: {
      backendPort: number
    }
  }
}

const getBackendUrl = () => {
  const port = window.electronAPI?.backendPort || 5174
  return `http://127.0.0.1:${port}`
}

export interface Note {
  id: number
  title: string
  content: string
  created_at: string
  updated_at: string
  is_deleted: boolean
  sort_order: number
}

export interface NoteCreate {
  title: string
  content: string
}

export interface NoteUpdate {
  title?: string
  content?: string
}

class NotesAPI {
  private baseUrl: string

  constructor() {
    this.baseUrl = getBackendUrl()
  }

  async getNotes(search?: string): Promise<Note[]> {
    const url = search 
      ? `${this.baseUrl}/notes?search=${encodeURIComponent(search)}`
      : `${this.baseUrl}/notes`
    const response = await fetch(url)
    if (!response.ok) throw new Error('Failed to fetch notes')
    return response.json()
  }

  async getTrash(): Promise<Note[]> {
    const response = await fetch(`${this.baseUrl}/notes/trash`)
    if (!response.ok) throw new Error('Failed to fetch trash')
    return response.json()
  }

  async getNote(id: number): Promise<Note> {
    const response = await fetch(`${this.baseUrl}/notes/${id}`)
    if (!response.ok) throw new Error('Failed to fetch note')
    return response.json()
  }

  async createNote(data: NoteCreate): Promise<Note> {
    const response = await fetch(`${this.baseUrl}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw new Error('Failed to create note')
    return response.json()
  }

  async updateNote(id: number, data: NoteUpdate): Promise<Note> {
    const response = await fetch(`${this.baseUrl}/notes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw new Error('Failed to update note')
    return response.json()
  }

  async deleteNote(id: number, permanent: boolean = false): Promise<void> {
    const url = permanent 
      ? `${this.baseUrl}/notes/${id}?permanent=true`
      : `${this.baseUrl}/notes/${id}`
    const response = await fetch(url, {
      method: 'DELETE',
    })
    if (!response.ok) throw new Error('Failed to delete note')
  }

  async restoreNote(id: number): Promise<Note> {
    const response = await fetch(`${this.baseUrl}/notes/${id}/restore`, {
      method: 'POST',
    })
    if (!response.ok) throw new Error('Failed to restore note')
    return response.json()
  }

  async reorderNotes(noteOrders: Array<{id: number, order: number}>): Promise<void> {
    const response = await fetch(`${this.baseUrl}/notes/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(noteOrders),
    })
    if (!response.ok) throw new Error('Failed to reorder notes')
  }
}

export const api = new NotesAPI()
