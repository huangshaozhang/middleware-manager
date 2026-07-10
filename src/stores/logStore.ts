import { defineStore } from 'pinia'
import { ref } from 'vue'
import { LogLevel } from '../types/log'
import type { LogEntry } from '../types/log'

export const useLogStore = defineStore('log', () => {
  const logs = ref<Record<string, LogEntry[]>>({})
  const MAX_LINES = 10000

  function appendLogs(serviceId: string, entries: Array<{ content: string; level: LogLevel; timestamp: number }>) {
    if (!logs.value[serviceId]) {
      logs.value[serviceId] = []
    }
    const existing = logs.value[serviceId]
    for (const entry of entries) {
      existing.push({
        content: entry.content,
        level: entry.level,
        timestamp: entry.timestamp
      })
    }
    if (existing.length > MAX_LINES) {
      logs.value[serviceId] = existing.slice(existing.length - MAX_LINES)
    }
  }

  function clearLogs(serviceId: string) {
    logs.value[serviceId] = []
  }

  function getLogs(serviceId: string): LogEntry[] {
    return logs.value[serviceId] || []
  }

  return { logs, appendLogs, clearLogs, getLogs }
})