import { ipcMain } from 'electron'
import { GroupManager } from '../services/GroupManager'

export function registerGroupHandlers(groupManager: GroupManager) {
  ipcMain.handle('group:list', async () => {
    return { groups: groupManager.listGroups() }
  })

  ipcMain.handle('group:create', async (_event, request) => {
    const result = groupManager.createGroup(request.name)
    if (!result.success) {
      return { error: { code: result.error, message: result.error === 'DUPLICATE_GROUP_NAME' ? '分组名称已存在' : result.error } }
    }
    return { group: result.group }
  })

  ipcMain.handle('group:delete', async (_event, request) => {
    const result = groupManager.deleteGroup(request.groupId)
    if (!result.success) {
      return { error: { code: 'DELETE_FAILED', message: result.error } }
    }
    return { success: true }
  })

  ipcMain.handle('group:assignService', async (_event, request) => {
    const result = groupManager.assignService(request.serviceId, request.groupName)
    if (!result.success) {
      return { error: { code: 'ASSIGN_FAILED', message: result.error } }
    }
    return { success: true }
  })
}