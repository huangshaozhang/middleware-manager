import { ConfigRepository } from './ConfigRepository'
import type { DependencyConfig } from '../../src/types/service'
import type { DependencyChainNode } from '../../src/types/dependency'

export class DependencyResolver {
  private configRepo: ConfigRepository

  constructor(configRepo: ConfigRepository) {
    this.configRepo = configRepo
  }

  getDependents(serviceId: string): Array<{ serviceId: string; serviceName: string }> {
    const service = this.configRepo.getServiceById(serviceId)
    if (!service) return []

    const services = this.configRepo.getServices()
    return services
      .filter(s => s.id !== serviceId && s.dependencies?.some(d => d.serviceName === service.name))
      .map(s => ({ serviceId: s.id, serviceName: s.name }))
  }

  getRunningDependents(serviceId: string, runningIds: Set<string>): Array<{ serviceId: string; serviceName: string; isRunning: boolean }> {
    const dependents = this.getDependents(serviceId)
    return dependents.map(d => ({
      ...d,
      isRunning: runningIds.has(d.serviceId)
    }))
  }

  resolveDependencyChain(serviceId: string): Array<{ serviceId: string; serviceName: string; readyWaitSeconds: number }> {
    const visited = new Set<string>()
    const result: Array<{ serviceId: string; serviceName: string; readyWaitSeconds: number }> = []
    const parentMap = new Map<string, string>()

    const visit = (id: string) => {
      if (visited.has(id)) return
      visited.add(id)

      const service = this.configRepo.getServiceById(id)
      if (!service) return

      for (const dep of service.dependencies || []) {
        const depService = this.configRepo.getServiceByName(dep.serviceName)
        if (depService && !visited.has(depService.id)) {
          parentMap.set(depService.id, id)
          visit(depService.id)
        }
      }

      if (id !== serviceId) {
        const svc = this.configRepo.getServiceById(id)
        const parentId = parentMap.get(id)
        const parentService = parentId ? this.configRepo.getServiceById(parentId) : null
        const depConfig = parentService?.dependencies?.find(d => d.serviceName === svc?.name)
        result.push({
          serviceId: id,
          serviceName: svc?.name || '',
          readyWaitSeconds: depConfig?.readyWaitSeconds ?? 5
        })
      }
    }

    visit(serviceId)
    return result
  }

  getDependencyChainTree(serviceId: string): DependencyChainNode | null {
    const service = this.configRepo.getServiceById(serviceId)
    if (!service) return null

    const buildTree = (id: string, visited: Set<string>): DependencyChainNode | null => {
      if (visited.has(id)) return null
      visited.add(id)

      const svc = this.configRepo.getServiceById(id)
      if (!svc) return null

      const children: DependencyChainNode[] = []
      for (const dep of svc.dependencies || []) {
        const depService = this.configRepo.getServiceByName(dep.serviceName)
        if (depService) {
          const child = buildTree(depService.id, new Set(visited))
          if (child) {
            children.push(child)
          }
        }
      }

      return {
        serviceId: id,
        serviceName: svc.name,
        readyWaitSeconds: 0,
        children
      }
    }

    return buildTree(serviceId, new Set())
  }

  validateDependencies(
    dependencies: DependencyConfig[],
    currentServiceId?: string
  ): { valid: boolean; errors: Array<{ type: 'NOT_FOUND' | 'SELF_DEPENDENCY' | 'CIRCULAR'; message: string }> } {
    const errors: Array<{ type: 'NOT_FOUND' | 'SELF_DEPENDENCY' | 'CIRCULAR'; message: string }> = []
    const currentService = currentServiceId ? this.configRepo.getServiceById(currentServiceId) : null

    for (const dep of dependencies) {
      const depService = this.configRepo.getServiceByName(dep.serviceName)
      if (!depService) {
        errors.push({ type: 'NOT_FOUND', message: `依赖服务不存在：${dep.serviceName}` })
        continue
      }

      if (currentService && dep.serviceName === currentService.name) {
        errors.push({ type: 'SELF_DEPENDENCY', message: '服务不能依赖自身' })
      }
    }

    if (currentService && errors.length === 0) {
      const cycleResult = this.detectCycleWithNewDeps(currentServiceId!, dependencies)
      if (cycleResult) {
        errors.push({ type: 'CIRCULAR', message: `存在循环依赖：${cycleResult.join(' → ')}` })
      }
    }

    return { valid: errors.length === 0, errors }
  }

  topologicalSort(serviceIds?: string[]): {
    sorted: Array<{ serviceId: string; serviceName: string; level: number }>
    cycles: string[][]
  } {
    const services = serviceIds
      ? this.configRepo.getServices().filter(s => serviceIds.includes(s.id))
      : this.configRepo.getServices()

    const inDegree = new Map<string, number>()
    const graph = new Map<string, string[]>()

    for (const s of services) {
      inDegree.set(s.id, 0)
      graph.set(s.id, [])
    }

    for (const s of services) {
      for (const dep of s.dependencies || []) {
        const depService = this.configRepo.getServiceByName(dep.serviceName)
        if (depService && services.some(sv => sv.id === depService.id)) {
          graph.get(depService.id)!.push(s.id)
          inDegree.set(s.id, (inDegree.get(s.id) || 0) + 1)
        }
      }
    }

    const cycles = this.findAllCycles(services)
    const sorted: Array<{ serviceId: string; serviceName: string; level: number }> = []
    const queue: Array<{ id: string; level: number }> = []

    for (const [id, degree] of inDegree) {
      if (degree === 0) queue.push({ id, level: 0 })
    }

    while (queue.length > 0) {
      const { id, level } = queue.shift()!
      const svc = this.configRepo.getServiceById(id)
      if (svc) {
        sorted.push({ serviceId: id, serviceName: svc.name, level })
      }

      for (const nextId of graph.get(id) || []) {
        const newDegree = (inDegree.get(nextId) || 1) - 1
        inDegree.set(nextId, newDegree)
        if (newDegree === 0) {
          queue.push({ id: nextId, level: level + 1 })
        }
      }
    }

    return { sorted, cycles }
  }

  private detectCycleWithNewDeps(serviceId: string, newDeps: DependencyConfig[]): string[] | null {
    const services = this.configRepo.getServices()
    const adj = new Map<string, string[]>()

    for (const s of services) {
      adj.set(s.name, (s.dependencies || []).map(d => d.serviceName))
    }

    const currentService = this.configRepo.getServiceById(serviceId)
    if (currentService) {
      adj.set(currentService.name, newDeps.map(d => d.serviceName))
    }

    const WHITE = 0, GRAY = 1, BLACK = 2
    const color = new Map<string, number>()
    const parent = new Map<string, string>()

    for (const name of adj.keys()) {
      color.set(name, WHITE)
    }

    const dfs = (name: string): string[] | null => {
      color.set(name, GRAY)
      for (const neighbor of adj.get(name) || []) {
        if (!adj.has(neighbor)) continue
        const c = color.get(neighbor)
        if (c === GRAY) {
          const cycle: string[] = [neighbor, name]
          let curr = name
          while (parent.get(curr) && parent.get(curr) !== neighbor) {
            curr = parent.get(curr)!
            cycle.push(curr)
          }
          cycle.push(neighbor)
          return cycle.reverse()
        }
        if (c === WHITE) {
          parent.set(neighbor, name)
          const result = dfs(neighbor)
          if (result) return result
        }
      }
      color.set(name, BLACK)
      return null
    }

    for (const name of adj.keys()) {
      if (color.get(name) === WHITE) {
        const result = dfs(name)
        if (result) return result
      }
    }

    return null
  }

  private findAllCycles(services: Array<{ id: string; name: string; dependencies: DependencyConfig[] }>): string[][] {
    const cycles: string[][] = []
    const adj = new Map<string, string[]>()

    for (const s of services) {
      adj.set(s.name, (s.dependencies || []).map(d => d.serviceName).filter(n => services.some(sv => sv.name === n)))
    }

    const WHITE = 0, GRAY = 1, BLACK = 2
    const color = new Map<string, number>()
    for (const name of adj.keys()) color.set(name, WHITE)

    const dfs = (name: string, path: string[]) => {
      color.set(name, GRAY)
      for (const neighbor of adj.get(name) || []) {
        if (color.get(neighbor) === GRAY) {
          const cycleStart = path.indexOf(neighbor)
          if (cycleStart >= 0) {
            cycles.push([...path.slice(cycleStart), neighbor])
          }
        } else if (color.get(neighbor) === WHITE) {
          dfs(neighbor, [...path, neighbor])
        }
      }
      color.set(name, BLACK)
    }

    for (const name of adj.keys()) {
      if (color.get(name) === WHITE) {
        dfs(name, [name])
      }
    }

    return cycles
  }
}