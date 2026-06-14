<template>
  <!-- Search Results View -->
  <SearchResultsPage v-if="store.viewMode === 'search-results'" />

  <!-- Workspace View -->
  <div v-else class="flex h-screen">
    <!-- Left: Document list -->
    <div class="w-64 bg-gray-900 p-4 flex flex-col gap-3 border-r border-gray-800">
      <div class="flex items-center justify-between">
        <h1 class="text-lg font-bold text-amber-400">古籍 OCR 标注平台</h1>
      </div>

      <div>
        <label class="block bg-amber-500 text-black text-center py-2 rounded cursor-pointer hover:bg-amber-400 text-sm font-medium">
          上传古籍图片
          <input type="file" accept="image/*" @change="onUpload" class="hidden" />
        </label>
      </div>

      <button @click="store.loadMockDocument()" class="bg-gray-800 py-2 rounded text-sm hover:bg-gray-700">
        加载示例文档
      </button>

      <!-- Search -->
      <div>
        <input v-model="store.searchQuery" @input="store.searchInDocuments(store.searchQuery)"
          placeholder="全文检索..." class="w-full bg-gray-800 rounded px-3 py-2 text-sm" />
        <div v-if="store.searchResults.length" class="mt-2 space-y-1">
          <button
            @click="store.setViewMode('search-results')"
            class="w-full flex items-center justify-between px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 rounded text-xs transition-colors">
            <span class="text-amber-300 font-medium">查看全部 {{ store.searchStats.totalHits }} 条结果</span>
            <span class="text-amber-400">→</span>
          </button>
          <div class="max-h-48 overflow-y-auto space-y-1 mt-1">
            <div v-for="r in store.searchResults.slice(0, 8)" :key="r.id"
              @click="store.locateResult(r)"
              class="bg-gray-800 rounded p-2 text-xs cursor-pointer hover:bg-gray-700 transition-colors"
              :class="store.locatedResultId === r.id ? 'ring-1 ring-amber-400' : ''">
              <div class="text-amber-300 mb-0.5">{{ r.documentName }}</div>
              <div class="flex justify-between">
                <span>{{ r.text }}</span>
                <span class="text-gray-500">{{ (r.confidence * 100).toFixed(0) }}%</span>
              </div>
            </div>
            <div v-if="store.searchResults.length > 8"
              @click="store.setViewMode('search-results')"
              class="text-center py-1.5 text-xs text-gray-500 hover:text-amber-400 cursor-pointer">
              ...还有 {{ store.searchResults.length - 8 }} 条结果，点击查看全部
            </div>
          </div>
        </div>
      </div>

      <!-- Document list -->
      <div class="flex-1 overflow-y-auto space-y-1">
        <div v-for="d in store.documents" :key="d.id" @click="store.currentDoc = d"
          class="bg-gray-800 rounded p-2 cursor-pointer text-sm"
          :class="store.currentDoc?.id === d.id ? 'ring-1 ring-amber-500' : ''">
          {{ d.name }}
          <div class="text-xs text-gray-500">{{ d.results.length }} 行识别</div>
        </div>
      </div>

      <!-- Export -->
      <button @click="doExport" class="bg-green-700 py-2 rounded text-sm hover:bg-green-600">
        导出 TEI/XML
      </button>
    </div>

    <!-- Center: Image + OCR overlay -->
    <div class="flex-1 relative bg-gray-950 overflow-hidden">
      <ImageCanvas v-if="store.currentDoc" />
      <div v-else class="flex items-center justify-center h-full text-gray-600">
        请上传古籍图片或加载示例文档
      </div>
    </div>

    <!-- Right: OCR results & annotations -->
    <div class="w-80 bg-gray-900 p-4 flex flex-col gap-3 border-l border-gray-800 overflow-y-auto" ref="rightPanelRef">
      <h3 class="text-amber-300 font-bold text-sm">OCR 识别结果</h3>
      <div v-if="store.currentDoc" class="space-y-2">
        <div v-for="r in store.currentDoc.results" :key="r.id"
          :ref="el => { if (el) ocrResultRefs[r.id] = el as HTMLElement }"
          class="bg-gray-800 rounded p-2 text-sm transition-all duration-300"
          :class="store.locatedResultId === r.id ? 'ring-2 ring-amber-400 bg-gray-700' : ''">
          <div class="flex justify-between">
            <span class="text-white font-medium">{{ r.text }}</span>
            <span class="text-xs px-2 py-0.5 rounded"
              :class="r.confidence > 0.9 ? 'bg-green-900 text-green-400' : 'bg-yellow-900 text-yellow-400'">
              {{ (r.confidence * 100).toFixed(0) }}%
            </span>
          </div>
          <div class="text-xs text-gray-400 mt-1">
            简体: {{ store.convertVariant(r.text) }}
          </div>
          <input v-model="r.corrected" placeholder="人工校正..."
            class="w-full bg-gray-700 rounded px-2 py-1 text-xs mt-1" />
        </div>
      </div>

      <h3 class="text-amber-300 font-bold text-sm mt-4">标注列表</h3>
      <div v-if="store.currentDoc" class="space-y-1">
        <div v-for="a in store.currentDoc.annotations" :key="a.id"
          class="bg-gray-800 rounded p-2 text-xs flex justify-between">
          <span>[{{ a.type }}] {{ a.label }}: {{ a.content }}</span>
          <button @click="store.removeAnnotation(a.id)" class="text-red-400 hover:underline">删除</button>
        </div>
        <div v-if="!store.currentDoc.annotations.length" class="text-gray-600 text-xs">
          在图片上拖拽框选区域添加标注
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, type ComponentPublicInstance } from 'vue'
import { useOcrStore } from './store/ocr'
import ImageCanvas from './components/ImageCanvas.vue'
import SearchResultsPage from './components/SearchResultsPage.vue'

const store = useOcrStore()
const rightPanelRef = ref<HTMLElement | null>(null)
const ocrResultRefs: Record<string, HTMLElement> = {}

watch(() => store.locatedResultId, async (id) => {
  if (!id) return
  await nextTick()
  const el = ocrResultRefs[id]
  if (el && rightPanelRef.value) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
})

function onUpload(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) store.uploadAndOCR(file)
}

function doExport() {
  const tei = store.exportTEI()
  if (!tei) return
  const blob = new Blob([tei], { type: 'application/xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${store.currentDoc?.name || 'export'}.xml`
  a.click()
  URL.revokeObjectURL(url)
}
</script>
