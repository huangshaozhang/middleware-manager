import { ipcMain } from 'electron'
import { ProcessManager } from '../services/ProcessManager'

export function registerProcessHandlers(processManager: ProcessManager) {
  ipcMain.handle('process:start', async (_event, request) => {
    const result = await processManager.startService(request.serviceId)
    if (!result.success) {
      return { error: { code: result.error, message: getErrorMessage(result.error), dependencySteps: result.dependencySteps } }
    }
    return { pid: result.pid, status: 'RUNNING', dependencySteps: result.dependencySteps }
  })

  ipcMain.handle('process:stop', async (_event, request) => {
    const result = processManager.stopService(request.serviceId, request.stopDependents || false)
    if (!result.success) {
      return { error: { code: result.error, message: getErrorMessage(result.error), dependentServices: result.dependentServices } }
    }
    return { status: 'STOPPED', forced: result.forced }
  })

  ipcMain.handle('process:restart', async (_event, request) => {
    const result = await processManager.restartService(request.serviceId)
    if (!result.success) {
      return { error: { code: result.error, message: getErrorMessage(result.error) } }
    }
    return { pid: result.pid, status: 'RUNNING' }
  })

  ipcMain.handle('process:startBatch', async (_event, request) => {
    const result = await processManager.startBatch(request.groupName)
    return result
  })

  ipcMain.handle('process:stopBatch', async (_event, request) => {
    const result = processManager.stopBatch(request.groupName)
    return result
  })
}

function getErrorMessage(code?: string): string {
  const messages: Record<string, string> = {
    ALREADY_RUNNING: '服务已在运行中',
    EXECUTABLE_NOT_FOUND: '启动失败：文件不存在',
    WORKING_DIR_NOT_FOUND: '启动失败：工作目录不存在',
    PERMISSION_DENIED: '启动失败：权限不足，请以管理员身份运行本应用',
    PROCESS_SPAWN_FAILED: '启动失败：进程创建失败',
    NOT_RUNNING: '服务未在运行中',
    STOP_TIMEOUT: '优雅停止超时，已强制终止进程',
    DEPENDENCY_START_FAILED: '依赖服务启动失败，当前服务启动已取消',
    DEPENDENT_SERVICE_RUNNING: '以下服务依赖该服务，请确认是否同时停止'
  }
  return messages[code || ''] || '未知错误'
}
