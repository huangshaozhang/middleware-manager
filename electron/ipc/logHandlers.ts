import { ipcMain } from 'electron'
import { LogCollector } from '../services/LogCollector'

export function registerLogHandlers(logCollector: LogCollector) {
  ipcMain.handle('log:subscribe', async (_event, request) => {
    logCollector.subscribe(request.serviceId)
    return { success: true }
  })

  ipcMain.handle('log:unsubscribe', async (_event, request) => {
    logCollector.unsubscribe(request.serviceId)
    return { success: true }
  })

  ipcMain.handle('log:clear', async (_event, request) => {
    logCollector.clear(request.serviceId)
    return { success: true }
  })
}