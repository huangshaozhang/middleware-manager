import { existsSync } from 'fs'
import { ConfigRepository } from './ConfigRepository'
import { DependencyResolver } from './DependencyResolver'
import { AuditLogger } from './AuditLogger'
import type { ServiceConfig, ServiceCreateRequest, ServiceUpdateRequest } from '../../src/types/service'

export class ServiceManager {
  private configRepo: ConfigRepository
  private auditLogger: AuditLogger
  private dependencyResolver: DependencyResolver

  constructor(configRepo: ConfigRepository, auditLogger: AuditLogger, dependencyResolver: DependencyResolver) {
    this.configRepo = configRepo
    this.auditLogger = auditLogger
    this.dependencyResolver = dependencyResolver
  }

  listServices(): ServiceConfig[] {
    return this.configRepo.getServices()
  }

  createService(request: ServiceCreateRequest): { success: boolean; service?: ServiceConfig; error?: string } {
    if (!request.name || request.name.trim().length === 0) {
      return { success: false, error: '服务名称不能为空' }
    }
    if (request.name.length > 50) {
      return { success: false, error: '服务名称不能超过50个字符' }
    }
    if (this.configRepo.getServiceByName(request.name)) {
      return { success: false, error: '服务名称已存在' }
    }
    if (!request.workingDir || request.workingDir.trim().length === 0) {
      return { success: false, error: '工作目录不能为空' }
    }
    if (!this.isAbsolutePath(request.workingDir)) {
      return { success: false, error: '工作目录必须为本地绝对路径' }
    }
    if (!existsSync(request.workingDir)) {
      return { success: false, error: `工作目录不存在：${request.workingDir}` }
    }
    if (!request.startCommand || request.startCommand.trim().length === 0) {
      return { success: false, error: '启动命令不能为空' }
    }
    if (this.hasDangerousChars(request.startCommand)) {
      return { success: false, error: '启动命令包含非法字符' }
    }
    if (request.stopCommand && this.hasDangerousChars(request.stopCommand)) {
      return { success: false, error: '停止命令包含非法字符' }
    }
    if (request.envVars && !this.validateEnvVars(request.envVars)) {
      return { success: false, error: '环境变量键和值不可为空，键不可重复' }
    }
    if (request.groupName && !this.configRepo.getGroupByName(request.groupName)) {
      return { success: false, error: `分组"${request.groupName}"不存在` }
    }

    if (request.dependencies && request.dependencies.length > 0) {
      const validation = this.dependencyResolver.validateDependencies(request.dependencies)
      if (!validation.valid) {
        return { success: false, error: validation.errors.map(e => e.message).join('; ') }
      }
    }

    const service: ServiceConfig = {
      id: this.configRepo.generateId(),
      name: request.name.trim(),
      startCommand: request.startCommand.trim(),
      workingDir: request.workingDir.trim(),
      stopCommand: request.stopCommand?.trim() || '',
      envVars: request.envVars || {},
      groupName: request.groupName || '',
      sortOrder: this.configRepo.getNextServiceSortOrder(),
      dependencies: request.dependencies || []
    }

    this.configRepo.addService(service)
    this.auditLogger.log('SERVICE_CREATE', `创建服务: ${service.name}`)
    return { success: true, service }
  }

  updateService(request: ServiceUpdateRequest): { success: boolean; service?: ServiceConfig; error?: string } {
    const existing = this.configRepo.getServiceById(request.id)
    if (!existing) {
      return { success: false, error: '服务不存在' }
    }

    if (request.name !== undefined && request.name !== existing.name) {
      if (this.configRepo.getServiceByName(request.name)) {
        return { success: false, error: '服务名称已存在' }
      }
    }
    if (request.workingDir !== undefined) {
      if (!request.workingDir.trim()) {
        return { success: false, error: '工作目录不能为空' }
      }
      if (!this.isAbsolutePath(request.workingDir)) {
        return { success: false, error: '工作目录必须为本地绝对路径' }
      }
      if (!existsSync(request.workingDir)) {
        return { success: false, error: `工作目录不存在：${request.workingDir}` }
      }
    }
    if (request.startCommand !== undefined) {
      if (!request.startCommand.trim()) {
        return { success: false, error: '启动命令不能为空' }
      }
      if (this.hasDangerousChars(request.startCommand)) {
        return { success: false, error: '启动命令包含非法字符' }
      }
    }
    if (request.stopCommand !== undefined && request.stopCommand.trim()) {
      if (this.hasDangerousChars(request.stopCommand)) {
        return { success: false, error: '停止命令包含非法字符' }
      }
    }
    if (request.envVars !== undefined && !this.validateEnvVars(request.envVars)) {
      return { success: false, error: '环境变量键和值不可为空，键不可重复' }
    }

    if (request.dependencies !== undefined) {
      const validation = this.dependencyResolver.validateDependencies(request.dependencies, request.id)
      if (!validation.valid) {
        return { success: false, error: validation.errors.map(e => e.message).join('; ') }
      }
    }

    const updated = this.configRepo.updateService(request.id, {
      ...(request.name !== undefined && { name: request.name.trim() }),
      ...(request.startCommand !== undefined && { startCommand: request.startCommand.trim() }),
      ...(request.workingDir !== undefined && { workingDir: request.workingDir.trim() }),
      ...(request.stopCommand !== undefined && { stopCommand: request.stopCommand.trim() }),
      ...(request.envVars !== undefined && { envVars: request.envVars }),
      ...(request.groupName !== undefined && { groupName: request.groupName }),
      ...(request.dependencies !== undefined && { dependencies: request.dependencies }),
    })

    this.auditLogger.log('SERVICE_UPDATE', `更新服务: ${updated?.name}`)
    return { success: true, service: updated || undefined }
  }

  deleteService(id: string): { success: boolean; error?: string } {
    const service = this.configRepo.getServiceById(id)
    if (!service) {
      return { success: false, error: '服务不存在' }
    }

    const dependents = this.dependencyResolver.getDependents(id)
    if (dependents.length > 0) {
      const names = dependents.map(d => d.serviceName).join('、')
      return { success: false, error: `该服务被以下服务依赖：${names}，请先解除依赖关系后再删除` }
    }

    this.configRepo.removeService(id)
    this.auditLogger.log('SERVICE_DELETE', `删除服务: ${service.name}`)
    return { success: true }
  }

  private isAbsolutePath(path: string): boolean {
    return /^[a-zA-Z]:\\/.test(path) || /^[a-zA-Z]:\//.test(path)
  }

  private hasDangerousChars(str: string): boolean {
    return [">>", "&&", "||"].some(ch => str.includes(ch)) || /(?<!>)>(?!>)/.test(str)
  }

  private validateEnvVars(envVars: Record<string, string>): boolean {
    const keys = Object.keys(envVars)
    for (const key of keys) {
      if (!key.trim() || !envVars[key].trim()) return false
    }
    const uniqueKeys = new Set(keys)
    return uniqueKeys.size === keys.length
  }
}
