import { FileService } from './FileService'
import { AuditLogger } from './AuditLogger'
import { runMigrations } from '../migrations/index'
import type { AppConfig, ServiceConfig, GroupConfig } from '../../src/types/service'

const CURRENT_VERSION = '2.0'

export class ConfigRepository {
  private config: AppConfig
  private fileService: FileService
  private auditLogger: AuditLogger

  constructor(fileService: FileService, auditLogger: AuditLogger) {
    this.fileService = fileService
    this.auditLogger = auditLogger
    this.config = this.loadConfig()
  }

  private loadConfig(): AppConfig {
    const content = this.fileService.readTextFile('config.json')
    if (!content) {
      return { version: CURRENT_VERSION, services: [], groups: [] }
    }

    try {
      const parsed = JSON.parse(content)
      if (!parsed.version || !Array.isArray(parsed.services)) {
        throw new Error('Invalid config format')
      }

      const migrated = runMigrations(parsed)
      if (migrated.version !== parsed.version) {
        this.auditLogger.log('CONFIG_MIGRATE', `配置版本迁移: ${parsed.version} → ${migrated.version}`)
        this.config = migrated
        for (const svc of this.config.services) {
          if (!svc.dependencies) {
            svc.dependencies = []
          }
        }
        this.saveConfig()
        return this.config
      }

      for (const svc of migrated.services) {
        if (!svc.dependencies) {
          svc.dependencies = []
        }
      }
      return migrated
    } catch {
      this.fileService.backupFile('config.json')
      this.auditLogger.log('CONFIG_RECOVER', '配置文件损坏已备份，已创建新配置文件')
      return { version: CURRENT_VERSION, services: [], groups: [] }
    }
  }

  private saveConfig(): boolean {
    const content = JSON.stringify(this.config, null, 2)
    const result = this.fileService.writeTextFileAtomic('config.json', content)
    if (!result) {
      this.auditLogger.log('CONFIG_SAVE_FAILED', '配置保存失败')
    }
    return result
  }

  getConfig(): AppConfig {
    return this.config
  }

  getServices(): ServiceConfig[] {
    return this.config.services
  }

  getGroups(): GroupConfig[] {
    return this.config.groups || []
  }

  addService(service: ServiceConfig): boolean {
    this.config.services.push(service)
    return this.saveConfig()
  }

  updateService(id: string, updates: Partial<ServiceConfig>): ServiceConfig | null {
    const idx = this.config.services.findIndex(s => s.id === id)
    if (idx === -1) return null
    Object.assign(this.config.services[idx], updates)
    this.saveConfig()
    return this.config.services[idx]
  }

  removeService(id: string): boolean {
    const idx = this.config.services.findIndex(s => s.id === id)
    if (idx === -1) return false
    this.config.services.splice(idx, 1)
    return this.saveConfig()
  }

  getServiceById(id: string): ServiceConfig | undefined {
    return this.config.services.find(s => s.id === id)
  }

  getServiceByName(name: string): ServiceConfig | undefined {
    return this.config.services.find(s => s.name === name)
  }

  addGroup(group: GroupConfig): boolean {
    if (!this.config.groups) this.config.groups = []
    this.config.groups.push(group)
    return this.saveConfig()
  }

  removeGroup(groupId: string): boolean {
    if (!this.config.groups) return false
    const group = this.config.groups.find(g => g.id === groupId)
    if (!group) return false
    this.config.groups = this.config.groups.filter(g => g.id !== groupId)
    for (const service of this.config.services) {
      if (service.groupName === group.name) {
        service.groupName = ''
      }
    }
    return this.saveConfig()
  }

  getGroupByName(name: string): GroupConfig | undefined {
    return (this.config.groups || []).find(g => g.name === name)
  }

  assignServiceToGroup(serviceId: string, groupName: string | undefined): boolean {
    const service = this.config.services.find(s => s.id === serviceId)
    if (!service) return false
    service.groupName = groupName || ''
    return this.saveConfig()
  }

  getNextServiceSortOrder(): number {
    if (this.config.services.length === 0) return 1
    return Math.max(...this.config.services.map(s => s.sortOrder)) + 1
  }

  getNextGroupSortOrder(): number {
    if (!this.config.groups || this.config.groups.length === 0) return 1
    return Math.max(...this.config.groups.map(g => g.sortOrder)) + 1
  }

  importConfig(imported: AppConfig): { importedCount: number; skippedCount: number } {
    const migrated = runMigrations(imported as any)
    let importedCount = 0
    let skippedCount = 0
    for (const service of migrated.services) {
      if (this.config.services.some(s => s.name === service.name)) {
        skippedCount++
        continue
      }
      if (!service.dependencies) {
        service.dependencies = []
      }
      service.id = this.generateId()
      this.config.services.push(service)
      importedCount++
    }
    if (migrated.groups) {
      for (const group of migrated.groups) {
        if ((this.config.groups || []).some(g => g.name === group.name)) {
          continue
        }
        group.id = this.generateId()
        if (!this.config.groups) this.config.groups = []
        this.config.groups.push(group)
      }
    }
    this.saveConfig()
    return { importedCount, skippedCount }
  }

  generateId(): string {
    return crypto.randomUUID()
  }
}
