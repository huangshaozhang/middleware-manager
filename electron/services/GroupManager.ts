import { ConfigRepository } from './ConfigRepository'
import { AuditLogger } from './AuditLogger'
import type { GroupConfig } from '../../src/types/service'

export class GroupManager {
  private configRepo: ConfigRepository
  private auditLogger: AuditLogger

  constructor(configRepo: ConfigRepository, auditLogger: AuditLogger) {
    this.configRepo = configRepo
    this.auditLogger = auditLogger
  }

  listGroups(): GroupConfig[] {
    return this.configRepo.getGroups()
  }

  createGroup(name: string): { success: boolean; group?: GroupConfig; error?: string } {
    if (!name || name.trim().length === 0) {
      return { success: false, error: '分组名称不能为空' }
    }
    if (name.length > 30) {
      return { success: false, error: '分组名称不能超过30个字符' }
    }
    if (this.configRepo.getGroupByName(name)) {
      return { success: false, error: 'DUPLICATE_GROUP_NAME' }
    }

    const group: GroupConfig = {
      id: this.configRepo.generateId(),
      name: name.trim(),
      sortOrder: this.configRepo.getNextGroupSortOrder()
    }

    this.configRepo.addGroup(group)
    this.auditLogger.log('GROUP_CREATE', `创建分组: ${group.name}`)
    return { success: true, group }
  }

  deleteGroup(groupId: string): { success: boolean; error?: string } {
    const groups = this.configRepo.getGroups()
    const group = groups.find(g => g.id === groupId)
    if (!group) {
      return { success: false, error: '分组不存在' }
    }

    this.configRepo.removeGroup(groupId)
    this.auditLogger.log('GROUP_DELETE', `删除分组: ${group.name}`)
    return { success: true }
  }

  assignService(serviceId: string, groupName?: string): { success: boolean; error?: string } {
    if (groupName && !this.configRepo.getGroupByName(groupName)) {
      return { success: false, error: `分组"${groupName}"不存在` }
    }
    this.configRepo.assignServiceToGroup(serviceId, groupName)
    this.auditLogger.log('GROUP_ASSIGN', `服务 ${serviceId} 归属分组: ${groupName || '无'}`)
    return { success: true }
  }
}