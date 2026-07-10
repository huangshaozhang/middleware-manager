export enum ServiceStatus {
  RUNNING = 'RUNNING',
  STOPPED = 'STOPPED',
  EXITED_ABNORMALLY = 'EXITED_ABNORMALLY'
}

export interface DependencyConfig {
  serviceName: string
  readyWaitSeconds: number
}

export interface ServiceConfig {
  id: string
  name: string
  startCommand: string
  workingDir: string
  stopCommand: string
  envVars: Record<string, string>
  groupName: string
  sortOrder: number
  dependencies: DependencyConfig[]
}

export interface ServiceCreateRequest {
  name: string
  startCommand: string
  workingDir: string
  stopCommand?: string
  envVars?: Record<string, string>
  groupName?: string
  dependencies?: DependencyConfig[]
}

export interface ServiceCreateResponse {
  service: ServiceConfig
}

export interface ServiceUpdateRequest {
  id: string
  name?: string
  startCommand?: string
  workingDir?: string
  stopCommand?: string
  envVars?: Record<string, string>
  groupName?: string
  dependencies?: DependencyConfig[]
}

export interface ServiceUpdateResponse {
  service: ServiceConfig
}

export interface ServiceDeleteRequest {
  id: string
}

export interface ServiceDeleteResponse {
  success: boolean
}

export interface ServiceListResponse {
  services: ServiceConfig[]
}

export interface AppConfig {
  version: string
  services: ServiceConfig[]
  groups: Array<{ id: string; name: string; sortOrder: number }>
}
