import { ServiceStatus } from './service'

export interface ServiceRuntime {
  serviceId: string
  status: ServiceStatus
  pid: number
  exitCode: number
  startedAt: string
  processStartTime: number
}

export interface ProcessStartRequest {
  serviceId: string
}

export interface ProcessStartResponse {
  pid: number
  status: ServiceStatus
}

export interface ProcessStopRequest {
  serviceId: string
}

export interface ProcessStopResponse {
  status: ServiceStatus
  forced: boolean
}

export interface ProcessRestartRequest {
  serviceId: string
}

export interface ProcessRestartResponse {
  pid: number
  status: ServiceStatus
}

export interface ProcessStartBatchRequest {
  groupName?: string
}

export interface BatchResultItem {
  serviceId: string
  serviceName: string
  success: boolean
  error?: string
}

export interface ProcessStartBatchResponse {
  results: BatchResultItem[]
  failedCount: number
}

export interface ProcessStopBatchRequest {
  groupName?: string
}

export interface ProcessStopBatchResponse {
  results: BatchResultItem[]
  failedCount: number
}

export interface StatusChangeEvent {
  serviceId: string
  previousStatus: ServiceStatus
  currentStatus: ServiceStatus
  pid?: number
  exitCode?: number
  startedAt?: string
}

export interface StatusGetAllResponse {
  statuses: Array<{
    serviceId: string
    status: ServiceStatus
    pid?: number
    exitCode?: number
    startedAt?: string
    uptime?: string
  }>
}

export interface RuntimeData {
  version: string
  runtimes: ServiceRuntime[]
}