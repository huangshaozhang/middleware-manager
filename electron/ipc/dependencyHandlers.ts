import { ipcMain } from 'electron'
import { DependencyResolver } from '../services/DependencyResolver'
import { ProcessManager } from '../services/ProcessManager'

export function registerDependencyHandlers(dependencyResolver: DependencyResolver, processManager: ProcessManager) {
  ipcMain.handle('dependency:checkDependents', async (_event, request) => {
    const runningIds = new Set(processManager.getRunningServiceIds())
    const dependents = dependencyResolver.getRunningDependents(request.serviceId, runningIds)
    return { dependents }
  })

  ipcMain.handle('dependency:getChain', async (_event, request) => {
    const chain = dependencyResolver.getDependencyChainTree(request.serviceId)
    return { chain }
  })

  ipcMain.handle('dependency:validate', async (_event, request) => {
    const result = dependencyResolver.validateDependencies(request.dependencies, request.excludeServiceId)
    return result
  })

  ipcMain.handle('dependency:topologicalSort', async (_event, request) => {
    const result = dependencyResolver.topologicalSort(request.serviceIds)
    return result
  })
}