import { contextBridge, ipcRenderer } from 'electron'

const api = {
  service: {
    list: () => ipcRenderer.invoke('service:list'),
    create: (data: any) => ipcRenderer.invoke('service:create', data),
    update: (data: any) => ipcRenderer.invoke('service:update', data),
    delete: (id: string) => ipcRenderer.invoke('service:delete', { id }),
  },
  process: {
    start: (serviceId: string) => ipcRenderer.invoke('process:start', { serviceId }),
    stop: (serviceId: string, stopDependents?: boolean) => ipcRenderer.invoke('process:stop', { serviceId, stopDependents }),
    restart: (serviceId: string) => ipcRenderer.invoke('process:restart', { serviceId }),
    startBatch: (groupName?: string) => ipcRenderer.invoke('process:startBatch', { groupName }),
    stopBatch: (groupName?: string) => ipcRenderer.invoke('process:stopBatch', { groupName }),
  },
  status: {
    getAll: () => ipcRenderer.invoke('status:getAll'),
    subscribe: (callback: (event: any, data: any) => void) => {
      ipcRenderer.on('status:change', callback)
      return () => ipcRenderer.removeListener('status:change', callback)
    },
  },
  log: {
    subscribe: (serviceId: string, callback: (event: any, data: any) => void) => {
      ipcRenderer.invoke('log:subscribe', { serviceId })
      ipcRenderer.on('log:data', callback)
      return () => {
        ipcRenderer.invoke('log:unsubscribe', { serviceId })
        ipcRenderer.removeListener('log:data', callback)
      }
    },
    unsubscribe: (serviceId: string) => ipcRenderer.invoke('log:unsubscribe', { serviceId }),
    clear: (serviceId: string) => ipcRenderer.invoke('log:clear', { serviceId }),
  },
  group: {
    list: () => ipcRenderer.invoke('group:list'),
    create: (name: string) => ipcRenderer.invoke('group:create', { name }),
    delete: (groupId: string) => ipcRenderer.invoke('group:delete', { groupId }),
    assignService: (serviceId: string, groupName?: string) =>
      ipcRenderer.invoke('group:assignService', { serviceId, groupName }),
  },
  config: {
    export: () => ipcRenderer.invoke('config:export'),
    import: (filePath: string) => ipcRenderer.invoke('config:import', { filePath }),
  },
  dialog: {
    showOpenDialog: (options: any) => ipcRenderer.invoke('dialog:showOpenDialog', options),
    showSaveDialog: (options: any) => ipcRenderer.invoke('dialog:showSaveDialog', options),
  },
  dependency: {
    checkDependents: (serviceId: string) => ipcRenderer.invoke('dependency:checkDependents', { serviceId }),
    getChain: (serviceId: string) => ipcRenderer.invoke('dependency:getChain', { serviceId }),
    validate: (dependencies: any[], excludeServiceId?: string) => ipcRenderer.invoke('dependency:validate', { dependencies, excludeServiceId }),
    topologicalSort: (serviceIds?: string[]) => ipcRenderer.invoke('dependency:topologicalSort', { serviceIds }),
  },
}

contextBridge.exposeInMainWorld('api', api)