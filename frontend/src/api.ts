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

export interface Category {
  id: number
  name: string
  is_favorite: boolean
  created_at: string
}

export interface CategoryCreate {
  name: string
}

export interface CategoryUpdate {
  name?: string
  is_favorite?: boolean
}

export interface Note {
  id: number
  title: string
  content: string
  category_id: number | null
  created_at: string
  updated_at: string
  is_deleted: boolean
  sort_order: number
}

export interface NoteCreate {
  title: string
  content: string
  category_id?: number | null
}

export interface NoteUpdate {
  title?: string
  content?: string
  category_id?: number | null
}

class NotesAPI {
  private baseUrl: string

  constructor() {
    this.baseUrl = getBackendUrl()
  }

  async getNotes(search?: string, categoryId?: number | null): Promise<Note[]> {
    let url = `${this.baseUrl}/notes?`
    const params = new URLSearchParams()
    if (search) params.append('search', search)
    if (categoryId !== undefined && categoryId !== null) params.append('category_id', categoryId.toString())
    url += params.toString()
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

  // Category methods
  async getCategories(): Promise<Category[]> {
    const response = await fetch(`${this.baseUrl}/categories`)
    if (!response.ok) throw new Error('Failed to fetch categories')
    return response.json()
  }

  async createCategory(data: CategoryCreate): Promise<Category> {
    const response = await fetch(`${this.baseUrl}/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw new Error('Failed to create category')
    return response.json()
  }

  async updateCategory(id: number, data: CategoryUpdate): Promise<Category> {
    const response = await fetch(`${this.baseUrl}/categories/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw new Error('Failed to update category')
    return response.json()
  }

  async deleteCategory(id: number): Promise<void> {
    const response = await fetch(`${this.baseUrl}/categories/${id}`, {
      method: 'DELETE',
    })
    if (!response.ok) throw new Error('Failed to delete category')
  }
}

export const api = new NotesAPI()
