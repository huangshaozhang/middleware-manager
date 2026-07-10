import type { DependencyConfig } from './service'

export interface DependencyCheckDependentsRequest {
  serviceId: string
}

export interface DependencyCheckDependentsResponse {
  dependents: Array<{
    serviceId: string
    serviceName: string
    isRunning: boolean
  }>
}

export interface DependencyGetChainRequest {
  serviceId: string
}

export interface DependencyChainNode {
  serviceId: string
  serviceName: string
  readyWaitSeconds: number
  children: DependencyChainNode[]
}

export interface DependencyGetChainResponse {
  chain: DependencyChainNode
}

export interface DependencyValidateRequest {
  serviceId?: string
  dependencies: DependencyConfig[]
  excludeServiceId?: string
}

export interface DependencyValidateResponse {
  valid: boolean
  errors: Array<{
    type: 'NOT_FOUND' | 'SELF_DEPENDENCY' | 'CIRCULAR'
    message: string
  }>
}

export interface DependencyTopologicalSortRequest {
  serviceIds?: string[]
}

export interface DependencyTopologicalSortResponse {
  sorted: Array<{
    serviceId: string
    serviceName: string
    level: number
  }>
  cycles: string[][]
}