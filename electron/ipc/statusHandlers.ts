import { ipcMain } from 'electron'
import { StatusMonitor } from '../services/StatusMonitor'

export function registerStatusHandlers(statusMonitor: StatusMonitor) {
  ipcMain.handle('status:getAll', async () => {
    return { statuses: statusMonitor.getAllStatuses() }
  })
}