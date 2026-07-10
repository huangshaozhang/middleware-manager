import { ipcMain } from 'electron'
import { ServiceManager } from '../services/ServiceManager'

export function registerServiceHandlers(serviceManager: ServiceManager) {
  ipcMain.handle('service:list', async () => {
    const services = serviceManager.listServices()
    return { services }
  })

  ipcMain.handle('service:create', async (_event, request) => {
    const result = serviceManager.createService(request)
    if (!result.success) {
      return { error: { code: 'VALIDATION_ERROR', message: result.error } }
    }
    return { service: result.service }
  })

  ipcMain.handle('service:update', async (_event, request) => {
    const result = serviceManager.updateService(request)
    if (!result.success) {
      return { error: { code: 'VALIDATION_ERROR', message: result.error } }
    }
    return { service: result.service }
  })

  ipcMain.handle('service:delete', async (_event, request) => {
    const result = serviceManager.deleteService(request.id)
    if (!result.success) {
      return { error: { code: 'DELETE_FAILED', message: result.error } }
    }
    return { success: true }
  })
}