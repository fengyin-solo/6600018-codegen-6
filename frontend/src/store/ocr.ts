import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import type { Document, OCRResult, Annotation, SearchResult, SearchResultWithContext, ViewMode } from '../types'

export const useOcrStore = defineStore('ocr', () => {
  const documents = ref<Document[]>([])
  const currentDoc = ref<Document | null>(null)
  const isLoading = ref(false)
  const searchQuery = ref('')
  const searchResults = ref<SearchResult[]>([])
  const searchResultsWithContext = ref<SearchResultWithContext[]>([])
  const locatedResultId = ref<string | null>(null)
  const viewMode = ref<ViewMode>('workspace')

  // Mock data
  const MOCK_DOC: Document = {
    id: '1',
    name: '论语·学而篇',
    imageUrl: '',
    results: [
      { id: 'r1', text: '子曰', bbox: [50, 30, 80, 40], confidence: 0.95 },
      { id: 'r2', text: '学而', bbox: [50, 80, 80, 40], confidence: 0.88 },
      { id: 'r3', text: '时习之', bbox: [50, 130, 120, 40], confidence: 0.91 },
      { id: 'r4', text: '不亦说乎', bbox: [50, 180, 160, 40], confidence: 0.87 },
      { id: 'r5', text: '有朋', bbox: [200, 30, 80, 40], confidence: 0.93 },
      { id: 'r6', text: '自远方来', bbox: [200, 80, 160, 40], confidence: 0.85 },
      { id: 'r7', text: '不亦乐乎', bbox: [200, 130, 160, 40], confidence: 0.92 },
    ],
    annotations: [],
    createdAt: '2025-01-15'
  }

  const VARIANT_DICT: Record<string, string> = {
    '説': '说', '學': '学', '習': '习', '遠': '远', '樂': '乐', '書': '书',
    '國': '国', '東': '东', '長': '长', '門': '门', '馬': '马', '鳥': '鸟',
    '風': '风', '雲': '云', '龍': '龙', '車': '车', '萬': '万', '見': '见',
  }

  function loadMockDocument() {
    documents.value = [MOCK_DOC]
    currentDoc.value = MOCK_DOC
  }

  async function uploadAndOCR(file: File) {
    isLoading.value = true
    try {
      const formData = new FormData()
      formData.append('file', file)
      const resp = await fetch('/api/ocr', { method: 'POST', body: formData })
      if (resp.ok) {
        const data = await resp.json()
        const doc: Document = {
          id: Date.now().toString(),
          name: file.name,
          imageUrl: URL.createObjectURL(file),
          results: data.results || [],
          annotations: [],
          createdAt: new Date().toISOString()
        }
        documents.value.push(doc)
        currentDoc.value = doc
      }
    } catch {
      // Use mock data as fallback
      loadMockDocument()
    } finally {
      isLoading.value = false
    }
  }

  function addAnnotation(type: Annotation['type'], bbox: [number, number, number, number], label: string, content: string) {
    if (!currentDoc.value) return
    currentDoc.value.annotations.push({
      id: Date.now().toString(),
      type, bbox, label, content
    })
  }

  function removeAnnotation(id: string) {
    if (!currentDoc.value) return
    currentDoc.value.annotations = currentDoc.value.annotations.filter(a => a.id !== id)
  }

  function convertVariant(text: string): string {
    return text.split('').map(c => VARIANT_DICT[c] || c).join('')
  }

  function searchInDocuments(query: string) {
    const q = query.toLowerCase()
    searchResults.value = documents.value.flatMap(d =>
      d.results
        .filter(r => r.text.includes(q) || (r.corrected || '').includes(q))
        .map(r => ({ ...r, documentId: d.id, documentName: d.name }))
    )
    searchResultsWithContext.value = documents.value.flatMap(d => {
      const hits: SearchResultWithContext[] = []
      d.results.forEach((r, idx) => {
        const matchText = r.text.toLowerCase()
        const matchCorrected = (r.corrected || '').toLowerCase()
        if (matchText.includes(q) || matchCorrected.includes(q)) {
          const CONTEXT_WINDOW = 3
          hits.push({
            ...r,
            documentId: d.id,
            documentName: d.name,
            contextBefore: d.results.slice(Math.max(0, idx - CONTEXT_WINDOW), idx),
            contextAfter: d.results.slice(idx + 1, Math.min(d.results.length, idx + 1 + CONTEXT_WINDOW)),
            matchIndex: idx
          })
        }
      })
      return hits
    })
  }

  function setViewMode(mode: ViewMode) {
    viewMode.value = mode
  }

  function toggleSearchResultsView() {
    viewMode.value = viewMode.value === 'search-results' ? 'workspace' : 'search-results'
  }

  const searchStats = computed(() => {
    const totalHits = searchResultsWithContext.value.length
    const docsHit = new Set(searchResultsWithContext.value.map(r => r.documentId)).size
    return { totalHits, docsHit }
  })

  function highlightText(text: string, query: string): { before: string; match: string; after: string }[] {
    if (!query) return [{ before: text, match: '', after: '' }]
    const q = query.toLowerCase()
    const src = text.toLowerCase()
    const segments: { before: string; match: string; after: string }[] = []
    let idx = 0
    let pos = 0
    while (pos < text.length) {
      const found = src.indexOf(q, pos)
      if (found === -1) {
        segments.push({ before: text.slice(pos), match: '', after: '' })
        break
      }
      if (found > pos) {
        segments.push({ before: text.slice(pos, found), match: '', after: '' })
      }
      segments.push({ before: '', match: text.slice(found, found + q.length), after: '' })
      pos = found + q.length
      idx++
    }
    return segments
  }

  function locateResult(result: SearchResult) {
    const doc = documents.value.find(d => d.id === result.documentId)
    if (doc) {
      currentDoc.value = doc
    }
    locatedResultId.value = result.id
    viewMode.value = 'workspace'
  }

  function clearLocate() {
    locatedResultId.value = null
  }

  function exportTEI(): string {
    if (!currentDoc.value) return ''
    let tei = '<?xml version="1.0" encoding="UTF-8"?>\n'
    tei += '<TEI xmlns="http://www.tei-c.org/ns/1.0">\n'
    tei += `  <teiHeader><fileDesc><titleStmt><title>${currentDoc.value.name}</title></titleStmt></fileDesc></teiHeader>\n`
    tei += '  <text><body>\n'
    for (const r of currentDoc.value.results) {
      tei += `    <seg type="line" xml:id="${r.id}" cert="${r.confidence}">${r.corrected || r.text}</seg>\n`
    }
    tei += '  </body></text>\n</TEI>'
    return tei
  }

  return {
    documents, currentDoc, isLoading, searchQuery, searchResults, searchResultsWithContext,
    locatedResultId, viewMode, searchStats,
    loadMockDocument, uploadAndOCR, addAnnotation, removeAnnotation,
    convertVariant, searchInDocuments, locateResult, clearLocate, exportTEI,
    setViewMode, toggleSearchResultsView, highlightText
  }
})
