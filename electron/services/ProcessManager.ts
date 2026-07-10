import { spawn, ChildProcess } from 'child_process'
import { existsSync } from 'fs'
import treeKill from 'tree-kill'
import { ConfigRepository } from './ConfigRepository'
import { DependencyResolver } from './DependencyResolver'
import { LogCollector } from './LogCollector'
import { AuditLogger } from './AuditLogger'
import { ServiceStatus } from '../../src/types/service'
import type { ServiceConfig } from '../../src/types/service'

interface ProcessInfo {
  process: ChildProcess | null
  pid: number
  startedAt: string
  processStartTime: number
  restored: boolean
}

interface DependencyStartStep {
  serviceId: string
  serviceName: string
  action: 'skipped' | 'started' | 'failed'
  error?: string
}

export class ProcessManager {
  private configRepo: ConfigRepository
  private logCollector: LogCollector
  private auditLogger: AuditLogger
  private dependencyResolver: DependencyResolver
  private processes: Map<string, ProcessInfo> = new Map()

  constructor(configRepo: ConfigRepository, logCollector: LogCollector, auditLogger: AuditLogger, dependencyResolver: DependencyResolver) {
    this.configRepo = configRepo
    this.logCollector = logCollector
    this.auditLogger = auditLogger
    this.dependencyResolver = dependencyResolver
  }

  async startService(serviceId: string): Promise<{ success: boolean; pid?: number; error?: string; dependencySteps?: DependencyStartStep[] }> {
    if (this.processes.has(serviceId)) {
      return { success: false, error: 'ALREADY_RUNNING' }
    }

    const service = this.configRepo.getServiceById(serviceId)
    if (!service) {
      return { success: false, error: '服务不存在' }
    }

    const dependencySteps: DependencyStartStep[] = []

    if (service.dependencies && service.dependencies.length > 0) {
      const chain = this.dependencyResolver.resolveDependencyChain(serviceId)

      for (const dep of chain) {
        if (this.processes.has(dep.serviceId)) {
          dependencySteps.push({ serviceId: dep.serviceId, serviceName: dep.serviceName, action: 'skipped' })
          continue
        }

        const depResult = await this.doStartProcess(dep.serviceId)
        if (!depResult.success) {
          dependencySteps.push({ serviceId: dep.serviceId, serviceName: dep.serviceName, action: 'failed', error: depResult.error })
          return {
            success: false,
            error: `DEPENDENCY_START_FAILED`,
            dependencySteps
          }
        }

        dependencySteps.push({ serviceId: dep.serviceId, serviceName: dep.serviceName, action: 'started' })

        if (dep.readyWaitSeconds > 0) {
          await this.sleep(dep.readyWaitSeconds * 1000)
        }
      }
    }

    const result = await this.doStartProcess(serviceId)
    return { ...result, dependencySteps }
  }

  private async doStartProcess(serviceId: string): Promise<{ success: boolean; pid?: number; error?: string }> {
    if (this.processes.has(serviceId)) {
      return { success: false, error: 'ALREADY_RUNNING' }
    }

    const service = this.configRepo.getServiceById(serviceId)
    if (!service) {
      return { success: false, error: '服务不存在' }
    }
    if (!existsSync(service.workingDir)) {
      return { success: false, error: 'WORKING_DIR_NOT_FOUND' }
    }

    try {
      const env = { ...process.env, ...service.envVars }

      const childProcess = spawn(service.startCommand, [], {
        cwd: service.workingDir,
        env,
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe']
      })

      if (!childProcess.pid) {
        return { success: false, error: 'PROCESS_SPAWN_FAILED' }
      }

      const now = new Date()
      const processInfo: ProcessInfo = {
        process: childProcess,
        pid: childProcess.pid,
        startedAt: now.toISOString().replace('T', ' ').substring(0, 19),
        processStartTime: Date.now(),
        restored: false
      }

      this.processes.set(serviceId, processInfo)
      this.logCollector.bindStreams(serviceId, childProcess)
      this.auditLogger.log('SERVICE_START', `启动服务: ${service.name} (PID: ${childProcess.pid})`)

      childProcess.on('exit', (code) => {
        this.processes.delete(serviceId)
        this.logCollector.onProcessExit(serviceId, code || 0)
        this.auditLogger.log('SERVICE_EXIT', `服务退出: ${service.name} (exit code: ${code})`)
      })

      return { success: true, pid: childProcess.pid }
    } catch (err: any) {
      if (err.code === 'EACCES' || err.code === 'EPERM') {
        return { success: false, error: 'PERMISSION_DENIED' }
      }
      return { success: false, error: 'PROCESS_SPAWN_FAILED' }
    }
  }

  stopService(serviceId: string, stopDependents: boolean = false): { success: boolean; forced?: boolean; error?: string; dependentServices?: string[] } {
    const processInfo = this.processes.get(serviceId)
    if (!processInfo) {
      return { success: false, error: 'NOT_RUNNING' }
    }

    const runningIds = new Set(this.processes.keys())
    const dependents = this.dependencyResolver.getRunningDependents(serviceId, runningIds)
    const runningDependents = dependents.filter(d => d.isRunning)

    if (runningDependents.length > 0 && !stopDependents) {
      return {
        success: false,
        error: 'DEPENDENT_SERVICE_RUNNING',
        dependentServices: runningDependents.map(d => d.serviceName)
      }
    }

    if (stopDependents && runningDependents.length > 0) {
      for (const dep of runningDependents) {
        const depInfo = this.processes.get(dep.serviceId)
        if (depInfo) {
          this.forceKillSync(dep.serviceId, depInfo, dep.serviceName)
        }
      }
    }

    const service = this.configRepo.getServiceById(serviceId)
    const serviceName = service?.name || serviceId

    if (service?.stopCommand) {
      return this.stopWithCommand(serviceId, processInfo, service.stopCommand, service.workingDir, serviceName)
    } else {
      return this.forceKill(serviceId, processInfo, serviceName)
    }
  }

  private stopWithCommand(serviceId: string, processInfo: ProcessInfo, stopCommand: string, workingDir: string, serviceName: string): { success: boolean; forced?: boolean; error?: string } {
    try {
      spawn(stopCommand, [], { cwd: workingDir, shell: true, stdio: 'ignore' })
    } catch {}

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        this.forceKillSync(serviceId, processInfo, serviceName)
        resolve({ success: true, forced: true })
      }, 10000)

      const checkInterval = setInterval(() => {
        if (!this.processes.has(serviceId)) {
          clearTimeout(timeout)
          clearInterval(checkInterval)
          this.auditLogger.log('SERVICE_STOP', `停止服务: ${serviceName}`)
          resolve({ success: true, forced: false })
          return
        }
        if (processInfo.restored) {
          try {
            process.kill(processInfo.pid, 0)
          } catch {
            this.processes.delete(serviceId)
            clearTimeout(timeout)
            clearInterval(checkInterval)
            this.auditLogger.log('SERVICE_STOP', `停止服务: ${serviceName}`)
            resolve({ success: true, forced: false })
          }
        }
      }, 500)
    }) as any
  }

  private forceKill(serviceId: string, processInfo: ProcessInfo, serviceName: string): { success: boolean; forced?: boolean } {
    this.forceKillSync(serviceId, processInfo, serviceName)
    return { success: true, forced: true }
  }

  private forceKillSync(serviceId: string, processInfo: ProcessInfo, serviceName: string): void {
    try {
      treeKill(processInfo.pid, 'SIGTERM')
    } catch {
      try {
        treeKill(processInfo.pid, 'SIGKILL')
      } catch {}
    }
    this.processes.delete(serviceId)
    this.auditLogger.log('SERVICE_STOP', `强制停止服务: ${serviceName} (PID: ${processInfo.pid})`)
  }

  async restartService(serviceId: string): Promise<{ success: boolean; pid?: number; error?: string }> {
    const processInfo = this.processes.get(serviceId)
    if (!processInfo) {
      return { success: false, error: 'NOT_RUNNING' }
    }

    this.forceKillSync(serviceId, processInfo, this.configRepo.getServiceById(serviceId)?.name || serviceId)

    await this.sleep(1000)
    return this.startService(serviceId)
  }

  async startBatch(groupName?: string): Promise<{ results: Array<{ serviceId: string; serviceName: string; success: boolean; error?: string }>; failedCount: number }> {
    const services = this.getServicesToStart(groupName)
    const serviceIds = services.map(s => s.id)
    const sortResult = this.dependencyResolver.topologicalSort(serviceIds)

    const results: Array<{ serviceId: string; serviceName: string; success: boolean; error?: string }> = []
    for (const item of sortResult.sorted) {
      if (this.processes.has(item.serviceId)) {
        results.push({ serviceId: item.serviceId, serviceName: item.serviceName, success: true })
        continue
      }
      const result = await this.startService(item.serviceId)
      results.push({
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        success: result.success,
        error: result.error
      })
    }

    return { results, failedCount: results.filter(r => !r.success).length }
  }

  stopBatch(groupName?: string): { results: Array<{ serviceId: string; serviceName: string; success: boolean; error?: string }>; failedCount: number } {
    const services = this.getServicesToStop(groupName)
    const sortResult = this.dependencyResolver.topologicalSort(services.map(s => s.id))
    const reversed = [...sortResult.sorted].reverse()

    const results: Array<{ serviceId: string; serviceName: string; success: boolean; error?: string }> = []
    for (const item of reversed) {
      const result = this.stopService(item.serviceId, true)
      results.push({
        serviceId: item.serviceId,
        serviceName: item.serviceName,
        success: result.success,
        error: result.error
      })
    }
    return { results, failedCount: results.filter(r => !r.success).length }
  }

  isRunning(serviceId: string): boolean {
    return this.processes.has(serviceId)
  }

  restoreProcess(serviceId: string, pid: number, startedAt: string): boolean {
    if (this.processes.has(serviceId)) return false
    try {
      process.kill(pid, 0)
    } catch {
      return false
    }
    const service = this.configRepo.getServiceById(serviceId)
    this.processes.set(serviceId, {
      process: null,
      pid,
      startedAt,
      processStartTime: new Date(startedAt).getTime() || Date.now(),
      restored: true
    })
    this.auditLogger.log('SERVICE_RESTORE', `恢复服务进程: ${service?.name || serviceId} (PID: ${pid})`)
    return true
  }

  removeRestoredProcess(serviceId: string): void {
    const info = this.processes.get(serviceId)
    if (info?.restored) {
      this.processes.delete(serviceId)
      const service = this.configRepo.getServiceById(serviceId)
      this.auditLogger.log('SERVICE_EXIT', `恢复的进程已退出: ${service?.name || serviceId} (PID: ${info.pid})`)
    }
  }

  getProcessInfo(serviceId: string): ProcessInfo | undefined {
    return this.processes.get(serviceId)
  }

  getRunningServiceIds(): string[] {
    return Array.from(this.processes.keys())
  }

  getProcessPid(serviceId: string): number | undefined {
    return this.processes.get(serviceId)?.pid
  }

  getProcessStartTime(serviceId: string): number | undefined {
    return this.processes.get(serviceId)?.processStartTime
  }

  getStartedAt(serviceId: string): string | undefined {
    return this.processes.get(serviceId)?.startedAt
  }

  private getServicesToStart(groupName?: string): ServiceConfig[] {
    const services = this.configRepo.getServices()
    return services.filter(s => {
      if (this.processes.has(s.id)) return false
      if (groupName && s.groupName !== groupName) return false
      return true
    })
  }

  private getServicesToStop(groupName?: string): ServiceConfig[] {
    const services = this.configRepo.getServices()
    return services.filter(s => {
      if (!this.processes.has(s.id)) return false
      if (groupName && s.groupName !== groupName) return false
      return true
    })
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}
