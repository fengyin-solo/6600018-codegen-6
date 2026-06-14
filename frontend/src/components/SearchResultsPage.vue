<template>
  <div class="h-full flex flex-col bg-gray-950 text-gray-100">
    <!-- Header -->
    <div class="bg-gray-900 border-b border-gray-800 px-6 py-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-4">
          <button @click="store.setViewMode('workspace')"
            class="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded text-sm transition-colors">
            <span class="text-amber-400">←</span>
            返回工作台
          </button>
          <h1 class="text-xl font-bold text-amber-400">检索结果定位</h1>
        </div>
        <div class="flex items-center gap-6">
          <div class="flex items-center gap-2 text-sm">
            <span class="text-gray-400">搜索词:</span>
            <span class="px-2 py-1 bg-amber-900/40 text-amber-300 rounded font-mono">
              {{ store.searchQuery || '(空)' }}
            </span>
          </div>
          <div class="flex items-center gap-4 text-sm">
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-amber-400"></span>
              <span class="text-gray-400">命中</span>
              <span class="font-bold text-white">{{ store.searchStats.totalHits }}</span>
              <span class="text-gray-500">处</span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-blue-400"></span>
              <span class="text-gray-400">涉及</span>
              <span class="font-bold text-white">{{ store.searchStats.docsHit }}</span>
              <span class="text-gray-500">份文档</span>
            </div>
          </div>
        </div>
      </div>
      <div v-if="store.searchResultsWithContext.length" class="mt-3 flex items-center gap-2">
        <span class="text-xs text-gray-500">快速导航:</span>
        <div class="flex flex-wrap gap-1.5">
          <button v-for="doc in groupedByDoc" :key="doc.documentId"
            @click="scrollToDoc(doc.documentId)"
            class="px-2.5 py-1 text-xs bg-gray-800 hover:bg-gray-700 rounded text-gray-300 transition-colors">
            {{ doc.documentName }}
            <span class="ml-1 text-amber-400">({{ doc.results.length }})</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Results Body -->
    <div class="flex-1 overflow-y-auto">
      <!-- Empty State -->
      <div v-if="!store.searchResultsWithContext.length" class="h-full flex flex-col items-center justify-center gap-4">
        <div class="w-32 h-32 rounded-full bg-gray-800 flex items-center justify-center">
          <span class="text-5xl text-gray-600">🔍</span>
        </div>
        <div class="text-center">
          <p class="text-lg text-gray-400">暂无搜索结果</p>
          <p class="text-sm text-gray-600 mt-1">请先在左侧栏输入关键词进行检索，或加载示例文档后搜索</p>
          <button v-if="!store.documents.length" @click="store.loadMockDocument()"
            class="mt-4 px-4 py-2 bg-amber-500 text-black rounded hover:bg-amber-400 text-sm font-medium">
            加载示例文档
          </button>
        </div>
      </div>

      <!-- Results List -->
      <div v-else class="max-w-5xl mx-auto px-6 py-6 space-y-8">
        <div v-for="group in groupedByDoc" :key="group.documentId"
          :ref="el => { if (el) docSectionRefs[group.documentId] = el as HTMLElement }"
          class="bg-gray-900 rounded-lg border border-gray-800 overflow-hidden">
          <!-- Document Header -->
          <div class="bg-gray-800/60 px-5 py-3 flex items-center justify-between border-b border-gray-800">
            <div class="flex items-center gap-3">
              <span class="text-xl">📜</span>
              <div>
                <h2 class="font-bold text-amber-300">{{ group.documentName }}</h2>
                <p class="text-xs text-gray-500 mt-0.5">共 {{ group.results.length }} 处命中 · 创建于 {{ group.documentCreatedAt }}</p>
              </div>
            </div>
            <button @click="jumpToDocument(group.documentId)"
              class="px-3 py-1.5 bg-amber-500/90 text-black rounded text-xs font-medium hover:bg-amber-400 transition-colors">
              打开该文档 →
            </button>
          </div>

          <!-- Search Hits -->
          <div class="divide-y divide-gray-800">
            <div v-for="(hit, hitIdx) in group.results" :key="hit.id"
              class="p-5 hover:bg-gray-800/30 transition-colors cursor-pointer group"
              @click="jumpToHit(hit)">
              <!-- Hit Header -->
              <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 bg-gray-800 rounded text-xs text-gray-400 font-mono">
                    #{{ hit.matchIndex + 1 }}
                  </span>
                  <span class="text-xs text-gray-500">置信度</span>
                  <span class="text-xs font-medium"
                    :class="hit.confidence > 0.9 ? 'text-green-400' : 'text-yellow-400'">
                    {{ (hit.confidence * 100).toFixed(0) }}%
                  </span>
                </div>
                <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button @click.stop="jumpToHit(hit)"
                    class="px-2.5 py-1 bg-amber-500/80 text-black rounded text-xs font-medium hover:bg-amber-400 transition-colors">
                    定位查看
                  </button>
                </div>
              </div>

              <div class="flex gap-5">
                <!-- Text Context -->
                <div class="flex-1 min-w-0">
                  <!-- Context Before -->
                  <div v-if="hit.contextBefore.length" class="space-y-1 mb-2 pl-6 border-l-2 border-gray-700/60">
                    <div v-for="before in hit.contextBefore" :key="before.id"
                      class="text-sm text-gray-500 font-light">
                      {{ before.text }}
                      <span v-if="before.corrected" class="text-gray-600 ml-2 text-xs">
                        (校正: {{ before.corrected }})
                      </span>
                    </div>
                  </div>

                  <!-- Matched Line -->
                  <div class="bg-gray-800/60 rounded-md p-3 border-l-4 border-amber-500">
                    <div class="text-base font-medium">
                      <template v-for="(seg, si) in store.highlightText(hit.text, store.searchQuery)" :key="si">
                        <span :class="seg.match ? 'bg-amber-500 text-black px-0.5 rounded font-bold' : 'text-white'">
                          {{ seg.before }}{{ seg.match }}{{ seg.after }}
                        </span>
                      </template>
                    </div>
                    <div v-if="hit.corrected" class="text-sm text-gray-400 mt-1.5">
                      <span class="text-gray-500 text-xs mr-2">校正文本:</span>
                      <template v-for="(seg, si) in store.highlightText(hit.corrected, store.searchQuery)" :key="'c'+si">
                        <span :class="seg.match ? 'bg-amber-500/70 text-black px-0.5 rounded' : ''">
                          {{ seg.before }}{{ seg.match }}{{ seg.after }}
                        </span>
                      </template>
                    </div>
                    <div class="text-xs text-gray-500 mt-1.5 flex items-center gap-3">
                      <span>简体: {{ store.convertVariant(hit.text) }}</span>
                    </div>
                  </div>

                  <!-- Context After -->
                  <div v-if="hit.contextAfter.length" class="space-y-1 mt-2 pl-6 border-l-2 border-gray-700/60">
                    <div v-for="after in hit.contextAfter" :key="after.id"
                      class="text-sm text-gray-500 font-light">
                      {{ after.text }}
                      <span v-if="after.corrected" class="text-gray-600 ml-2 text-xs">
                        (校正: {{ after.corrected }})
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Mini Image Preview -->
                <div class="flex-shrink-0">
                  <div class="w-40 h-32 bg-gray-950 rounded-md border border-gray-700 overflow-hidden relative"
                    :class="group.imageUrl ? '' : 'flex items-center justify-center'">
                    <template v-if="group.imageUrl">
                      <img :src="group.imageUrl" class="w-full h-full object-contain" />
                      <svg class="absolute inset-0 w-full h-full pointer-events-none">
                        <rect
                          :x="scaleBbox(hit.bbox, group).x"
                          :y="scaleBbox(hit.bbox, group).y"
                          :width="scaleBbox(hit.bbox, group).w"
                          :height="scaleBbox(hit.bbox, group).h"
                          fill="rgba(245,158,11,0.35)"
                          stroke="#f59e0b"
                          stroke-width="2"
                        />
                      </svg>
                    </template>
                    <template v-else>
                      <div class="relative w-full h-full" ref="miniCanvasRef">
                        <canvas class="w-full h-full" :ref="el => drawMiniMock(el, group, hit, hitIdx)" />
                      </div>
                    </template>
                    <div class="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/70 rounded text-[10px] text-amber-300 font-mono">
                      {{ hit.bbox[0] }},{{ hit.bbox[1] }}
                    </div>
                  </div>
                  <div class="text-center mt-1.5 text-[10px] text-gray-500">
                    区域预览 · 点击定位
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="bg-gray-900 border-t border-gray-800 px-6 py-2.5 flex items-center justify-between">
      <div class="text-xs text-gray-500">
        提示: 点击任意命中条目可直接跳转至工作台并定位到对应文档和图片区域
      </div>
      <button @click="store.setViewMode('workspace')"
        class="px-3 py-1 bg-gray-800 hover:bg-gray-700 rounded text-xs text-gray-300 transition-colors">
        返回工作台
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useOcrStore } from '../store/ocr'
import type { SearchResultWithContext, OCRResult, Document } from '../types'

const store = useOcrStore()

interface DocGroup {
  documentId: string
  documentName: string
  documentCreatedAt: string
  imageUrl: string
  doc: Document
  results: SearchResultWithContext[]
}

const docSectionRefs: Record<string, HTMLElement> = {}
const miniCanvasRef = ref<HTMLElement | null>(null)

const groupedByDoc = computed<DocGroup[]>(() => {
  const map = new Map<string, DocGroup>()
  for (const hit of store.searchResultsWithContext) {
    const doc = store.documents.find(d => d.id === hit.documentId)
    if (!map.has(hit.documentId)) {
      map.set(hit.documentId, {
        documentId: hit.documentId,
        documentName: hit.documentName,
        documentCreatedAt: doc?.createdAt || '-',
        imageUrl: doc?.imageUrl || '',
        doc: doc!,
        results: []
      })
    }
    map.get(hit.documentId)!.results.push(hit)
  }
  return Array.from(map.values())
})

function scaleBbox(bbox: [number, number, number, number], group: DocGroup) {
  const scaleX = 160 / 800
  const scaleY = 128 / 600
  return {
    x: bbox[0] * scaleX,
    y: bbox[1] * scaleY,
    w: Math.max(bbox[2] * scaleX, 4),
    h: Math.max(bbox[3] * scaleY, 4)
  }
}

function drawMiniMock(el: HTMLCanvasElement | null, group: DocGroup, hit: SearchResultWithContext, hitIdx: number) {
  if (!el) return
  const ctx = el.getContext('2d')
  if (!ctx) return
  const w = el.width = el.offsetWidth * 2
  const h = el.height = el.offsetHeight * 2
  ctx.fillStyle = '#f5e6c8'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(139,90,43,0.1)'
  for (let i = 0; i < 500; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1)
  }
  if (group.doc && group.doc.results) {
    ctx.fillStyle = '#2d1810'
    ctx.font = 'bold 14px serif'
    group.doc.results.forEach((r, i) => {
      const sx = (r.bbox[0] / 800) * w
      const sy = (r.bbox[1] / 600) * h
      const sw = (r.bbox[2] / 800) * w
      const sh = (r.bbox[3] / 600) * h
      ctx.globalAlpha = 0.5
      ctx.fillText(r.text.slice(0, 4), sx + 2, sy + sh - 2)
      ctx.globalAlpha = 1
      if (r.id === hit.id) {
        ctx.fillStyle = 'rgba(245,158,11,0.35)'
        ctx.fillRect(sx, sy, sw, sh)
        ctx.strokeStyle = '#f59e0b'
        ctx.lineWidth = 3
        ctx.strokeRect(sx, sy, sw, sh)
        ctx.fillStyle = '#2d1810'
      }
    })
  }
}

function jumpToHit(hit: SearchResultWithContext) {
  store.locateResult(hit)
}

function jumpToDocument(docId: string) {
  const doc = store.documents.find(d => d.id === docId)
  if (doc) {
    store.currentDoc = doc
    store.clearLocate()
    store.setViewMode('workspace')
  }
}

function scrollToDoc(docId: string) {
  const el = docSectionRefs[docId]
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
</script>
