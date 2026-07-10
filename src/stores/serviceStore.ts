import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ServiceStatus } from '../types/service'
import type { ServiceConfig } from '../types/service'

export const useServiceStore = defineStore('service', () => {
  const services = ref<ServiceConfig[]>([])
  const statuses = ref<Record<string, {
    status: ServiceStatus
    pid?: number
    exitCode?: number
    startedAt?: string
    uptime?: string
  }>>({})
  const selectedServiceId = ref<string | null>(null)

  const runningCount = computed(() =>
    Object.values(statuses.value).filter(s => s.status === ServiceStatus.RUNNING).length
  )
  const stoppedCount = computed(() =>
    Object.values(statuses.value).filter(s => s.status === ServiceStatus.STOPPED).length
  )
  const errorCount = computed(() =>
    Object.values(statuses.value).filter(s => s.status === ServiceStatus.EXITED_ABNORMALLY).length
  )

  async function fetchServices() {
    const result = await window.api.service.list()
    if (result.services) {
      services.value = result.services
    }
  }

  async function fetchStatuses() {
    const result = await window.api.status.getAll()
    if (result.statuses) {
      const map: Record<string, any> = {}
      for (const s of result.statuses) {
        map[s.serviceId] = s
      }
      statuses.value = map
    }
  }

  function updateStatus(serviceId: string, data: any) {
    statuses.value[serviceId] = {
      ...statuses.value[serviceId],
      ...data
    }
  }

  function selectService(serviceId: string | null) {
    selectedServiceId.value = serviceId
  }

  return {
    services,
    statuses,
    selectedServiceId,
    runningCount,
    stoppedCount,
    errorCount,
    fetchServices,
    fetchStatuses,
    updateStatus,
    selectService
  }
})