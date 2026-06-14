export interface OCRResult {
  id: string
  text: string
  bbox: [number, number, number, number]  // x, y, w, h
  confidence: number
  corrected?: string
}

export interface Document {
  id: string
  name: string
  imageUrl: string
  results: OCRResult[]
  annotations: Annotation[]
  createdAt: string
}

export interface Annotation {
  id: string
  type: 'region' | 'character' | 'note'
  bbox: [number, number, number, number]
  label: string
  content: string
}

export interface SearchResult extends OCRResult {
  documentId: string
  documentName: string
}

export interface SearchResultWithContext extends SearchResult {
  contextBefore: OCRResult[]
  contextAfter: OCRResult[]
  matchIndex: number
}

export type ViewMode = 'workspace' | 'search-results'

export interface VariantChar {
  ancient: string
  modern: string
  frequency: number
}
