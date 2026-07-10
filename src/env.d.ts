declare global {
  interface Window {
    api: {
      service: {
        list: () => Promise<any>
        create: (data: any) => Promise<any>
        update: (data: any) => Promise<any>
        delete: (id: string) => Promise<any>
      }
      process: {
        start: (serviceId: string) => Promise<any>
        stop: (serviceId: string, stopDependents?: boolean) => Promise<any>
        restart: (serviceId: string) => Promise<any>
        startBatch: (groupName?: string) => Promise<any>
        stopBatch: (groupName?: string) => Promise<any>
      }
      status: {
        getAll: () => Promise<any>
        subscribe: (callback: (event: any, data: any) => void) => () => void
      }
      log: {
        subscribe: (serviceId: string, callback: (event: any, data: any) => void) => () => void
        unsubscribe: (serviceId: string) => Promise<any>
        clear: (serviceId: string) => Promise<any>
      }
      group: {
        list: () => Promise<any>
        create: (name: string) => Promise<any>
        delete: (groupId: string) => Promise<any>
        assignService: (serviceId: string, groupName?: string) => Promise<any>
      }
      config: {
        export: () => Promise<any>
        import: (filePath: string) => Promise<any>
      }
      dialog: {
        showOpenDialog: (options: any) => Promise<any>
        showSaveDialog: (options: any) => Promise<any>
      }
      dependency: {
        checkDependents: (serviceId: string) => Promise<any>
        getChain: (serviceId: string) => Promise<any>
        validate: (dependencies: any[], excludeServiceId?: string) => Promise<any>
        topologicalSort: (serviceIds?: string[]) => Promise<any>
      }
    }
  }
}

export {}
