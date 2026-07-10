import { BrowserWindow, Notification, app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } from 'fs'
import { ConfigRepository } from './ConfigRepository'
import { ProcessManager } from './ProcessManager'
import { AuditLogger } from './AuditLogger'
import { ServiceStatus } from '../../src/types/service'
import type { ServiceRuntime, RuntimeData, StatusChangeEvent } from '../../src/types/process'

export class StatusMonitor {
  private configRepo: ConfigRepository
  private processManager: ProcessManager
  private mainWindow: BrowserWindow
  private auditLogger: AuditLogger
  private intervalId: ReturnType<typeof setInterval> | null = null
  private runtimes: Map<string, ServiceRuntime> = new Map()
  private readonly POLL_INTERVAL = 5000
  private userDataPath: string

  constructor(configRepo: ConfigRepository, processManager: ProcessManager, mainWindow: BrowserWindow, auditLogger: AuditLogger) {
    this.configRepo = configRepo
    this.processManager = processManager
    this.mainWindow = mainWindow
    this.auditLogger = auditLogger
    this.userDataPath = app.getPath('userData')
    this.loadRuntimeData()
  }

  start(): void {
    if (this.intervalId) return
    this.restoreStates()
    this.intervalId = setInterval(() => this.poll(), this.POLL_INTERVAL)
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }

  private poll(): void {
    const services = this.configRepo.getServices()
    for (const service of services) {
      const prev = this.runtimes.get(service.id)
      const current = this.getRuntime(service.id)

      if (prev && current && prev.status !== current.status) {
        this.onStatusChange({
          serviceId: service.id,
          previousStatus: prev.status,
          currentStatus: current.status,
          pid: current.pid || undefined,
          exitCode: current.exitCode || undefined,
          startedAt: current.startedAt || undefined
        })
      }

      this.runtimes.set(service.id, current)
    }
  }

  private getRuntime(serviceId: string): ServiceRuntime {
    const isRunning = this.processManager.isRunning(serviceId)
    const existing = this.runtimes.get(serviceId)

    if (isRunning) {
      const pid = this.processManager.getProcessPid(serviceId) || 0
      const processInfo = this.processManager.getProcessInfo(serviceId)
      if (processInfo?.restored) {
        try {
          process.kill(pid, 0)
        } catch {
          this.processManager.removeRestoredProcess(serviceId)
          return {
            serviceId,
            status: ServiceStatus.STOPPED,
            pid: 0,
            exitCode: -1,
            startedAt: existing?.startedAt || '',
            processStartTime: 0
          }
        }
      }
      return {
        serviceId,
        status: ServiceStatus.RUNNING,
        pid,
        exitCode: 0,
        startedAt: this.processManager.getStartedAt(serviceId) || '',
        processStartTime: this.processManager.getProcessStartTime(serviceId) || 0
      }
    }

    if (existing && existing.status === ServiceStatus.RUNNING) {
      return {
        serviceId,
        status: ServiceStatus.EXITED_ABNORMALLY,
        pid: 0,
        exitCode: -1,
        startedAt: existing.startedAt,
        processStartTime: 0
      }
    }

    return existing || {
      serviceId,
      status: ServiceStatus.STOPPED,
      pid: 0,
      exitCode: 0,
      startedAt: '',
      processStartTime: 0
    }
  }

  private onStatusChange(event: StatusChangeEvent): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('status:change', event)
    }

    if (event.previousStatus === ServiceStatus.RUNNING && event.currentStatus === ServiceStatus.EXITED_ABNORMALLY) {
      const service = this.configRepo.getServiceById(event.serviceId)
      const serviceName = service?.name || event.serviceId
      try {
        new Notification({
          title: '服务异常退出',
          body: `${serviceName} 服务异常退出`
        }).show()
      } catch {}
      this.auditLogger.log('SERVICE_CRASH', `服务异常退出: ${serviceName}`)
    }
  }

  private restoreStates(): void {
    const services = this.configRepo.getServices()
    for (const service of services) {
      const runtime = this.runtimes.get(service.id)
      if (runtime && runtime.pid && runtime.pid > 0) {
        try {
          process.kill(runtime.pid, 0)
          this.processManager.restoreProcess(service.id, runtime.pid, runtime.startedAt)
          this.runtimes.set(service.id, {
            ...runtime,
            status: ServiceStatus.RUNNING
          })
        } catch {
          this.runtimes.set(service.id, {
            ...runtime,
            status: ServiceStatus.STOPPED,
            pid: 0
          })
        }
      }
    }
  }

  private loadRuntimeData(): void {
    const filePath = join(this.userDataPath, 'runtime.json')
    if (!existsSync(filePath)) return
    try {
      const content = readFileSync(filePath, 'utf-8')
      const data = JSON.parse(content) as RuntimeData
      for (const rt of data.runtimes) {
        this.runtimes.set(rt.serviceId, rt)
      }
    } catch {}
  }

  saveRuntimeData(): void {
    const services = this.configRepo.getServices()
    const runtimes: ServiceRuntime[] = []
    for (const service of services) {
      const rt = this.getRuntime(service.id)
      runtimes.push(rt)
    }
    const data: RuntimeData = { version: '1.0', runtimes }
    const filePath = join(this.userDataPath, 'runtime.json')
    const tmpPath = filePath + '.tmp'
    try {
      writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
      renameSync(tmpPath, filePath)
    } catch {
      try { unlinkSync(tmpPath) } catch {}
    }
  }

  getAllStatuses(): Array<{
    serviceId: string
    status: ServiceStatus
    pid?: number
    exitCode?: number
    startedAt?: string
    uptime?: string
  }> {
    const services = this.configRepo.getServices()
    return services.map(s => {
      const rt = this.getRuntime(s.id)
      let uptime: string | undefined
      if (rt.status === ServiceStatus.RUNNING && rt.startedAt) {
        const startMs = new Date(rt.startedAt).getTime()
        const diffMs = Date.now() - startMs
        const hours = Math.floor(diffMs / 3600000)
        const minutes = Math.floor((diffMs % 3600000) / 60000)
        uptime = `${hours}小时${minutes}分钟`
      }
      return {
        serviceId: s.id,
        status: rt.status,
        pid: rt.pid || undefined,
        exitCode: rt.exitCode || undefined,
        startedAt: rt.startedAt || undefined,
        uptime
      }
    })
  }

  getStatus(serviceId: string): ServiceRuntime {
    return this.getRuntime(serviceId)
  }
}
