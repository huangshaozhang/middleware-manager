import { appendFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs'
import { join } from 'path'

export class AuditLogger {
  private logDir: string

  constructor(basePath: string) {
    this.logDir = join(basePath, 'logs')
    if (!existsSync(this.logDir)) {
      mkdirSync(this.logDir, { recursive: true })
    }
    this.cleanOldLogs()
  }

  log(action: string, detail: string): void {
    const date = new Date().toISOString().split('T')[0]
    const logFile = join(this.logDir, `audit-${date}.log`)
    const timestamp = new Date().toISOString()
    const line = `[${timestamp}] ${action}: ${detail}\n`
    try {
      appendFileSync(logFile, line, 'utf-8')
    } catch {}
  }

  private cleanOldLogs(): void {
    try {
      const files = readdirSync(this.logDir)
      const auditFiles = files
        .filter(f => f.startsWith('audit-') && f.endsWith('.log'))
        .sort()
      while (auditFiles.length > 7) {
        const oldFile = auditFiles.shift()!
        try { unlinkSync(join(this.logDir, oldFile)) } catch {}
      }
    } catch {}
  }
}