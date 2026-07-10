<template>
  <div class="log-viewer">
    <div class="log-toolbar">
      <span class="log-title">{{ serviceName }} - 日志</span>
      <div class="log-actions">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索日志..."
          size="small"
          clearable
          style="width: 200px"
          :prefix-icon="Search"
        />
        <el-button size="small" @click="clearLogs">清空日志</el-button>
      </div>
    </div>
    <div class="log-content" ref="logContainer" @scroll="handleScroll">
      <div
        v-for="(entry, index) in filteredLogs"
        :key="index"
        class="log-line"
        :class="getLevelClass(entry.level)"
        v-html="highlightSearch(entry.content)"
      ></div>
      <div v-if="!filteredLogs.length" class="log-empty">暂无日志</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { useServiceStore } from '../stores/serviceStore'
import { useLogStore } from '../stores/logStore'
import { LogLevel } from '../types/log'

const serviceStore = useServiceStore()
const logStore = useLogStore()

const searchKeyword = ref('')
const logContainer = ref<HTMLElement | null>(null)
const autoScroll = ref(true)

const serviceName = computed(() => {
  const id = serviceStore.selectedServiceId
  if (!id) return '未选择服务'
  const s = serviceStore.services.find(s => s.id === id)
  return s?.name || '未选择服务'
})

const currentLogs = computed(() => {
  const id = serviceStore.selectedServiceId
  if (!id) return []
  return logStore.getLogs(id)
})

const filteredLogs = computed(() => {
  if (!searchKeyword.value) return currentLogs.value
  const kw = searchKeyword.value.toLowerCase()
  return currentLogs.value.filter(l => l.content.toLowerCase().includes(kw))
})

watch(currentLogs, () => {
  if (autoScroll.value) {
    nextTick(() => {
      if (logContainer.value) {
        logContainer.value.scrollTop = logContainer.value.scrollHeight
      }
    })
  }
}, { deep: true })

function handleScroll() {
  if (!logContainer.value) return
  const el = logContainer.value
  const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30
  autoScroll.value = atBottom
}

function getLevelClass(level: LogLevel): string {
  switch (level) {
    case LogLevel.ERROR: return 'log-error'
    case LogLevel.WARN: return 'log-warn'
    case LogLevel.INFO: return 'log-info'
    case LogLevel.DEBUG: return 'log-debug'
    default: return ''
  }
}

function highlightSearch(content: string): string {
  if (!searchKeyword.value) return escapeHtml(content)
  const escaped = escapeHtml(content)
  const kw = escapeHtml(searchKeyword.value)
  const regex = new RegExp(`(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
  return escaped.replace(regex, '<mark>$1</mark>')
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function clearLogs() {
  const id = serviceStore.selectedServiceId
  if (!id) return
  await window.api.log.clear(id)
  logStore.clearLogs(id)
}
</script>

<style scoped>
.log-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #1e1e1e;
}

.log-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: #2d2d2d;
  border-bottom: 1px solid #3e3e3e;
}

.log-title {
  color: #ccc;
  font-size: 13px;
}

.log-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.log-content {
  flex: 1;
  overflow-y: auto;
  padding: 4px 0;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.6;
}

.log-line {
  padding: 0 12px;
  color: #d4d4d4;
  white-space: pre-wrap;
  word-break: break-all;
}

.log-line:hover {
  background: #2a2d2e;
}

.log-error { color: #f56c6c; }
.log-warn { color: #e6a23c; }
.log-info { color: #d4d4d4; }
.log-debug { color: #6c6c6c; }

.log-empty {
  text-align: center;
  color: #6c6c6c;
  padding: 60px;
}

mark {
  background: #e6a23c;
  color: #1e1e1e;
  border-radius: 2px;
  padding: 0 2px;
}
</style>