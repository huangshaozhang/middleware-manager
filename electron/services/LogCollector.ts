import { ChildProcess } from 'child_process'
import { BrowserWindow } from 'electron'
import iconvLite from 'iconv-lite'
import { LogLevel } from '../../src/types/log'
import type { LogDataEvent } from '../../src/types/log'

interface LogBuffer {
  lines: Array<{ content: string; level: LogLevel; timestamp: number }>
  timerId: ReturnType<typeof setTimeout> | null
}

export class LogCollector {
  private mainWindow: BrowserWindow
  private buffers: Map<string, LogBuffer> = new Map()
  private subscribers: Set<string> = new Set()
  private readonly BATCH_INTERVAL = 100
  private readonly MAX_LINES = 10000

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow
  }

  bindStreams(serviceId: string, childProcess: ChildProcess): void {
    this.buffers.set(serviceId, { lines: [], timerId: null })
    this.startFlushTimer(serviceId)

    if (childProcess.stdout) {
      childProcess.stdout.on('data', (chunk: Buffer) => {
        const text = this.decodeBuffer(chunk)
        this.appendLines(serviceId, text, LogLevel.INFO)
      })
    }

    if (childProcess.stderr) {
      childProcess.stderr.on('data', (chunk: Buffer) => {
        const text = this.decodeBuffer(chunk)
        this.appendLines(serviceId, text, LogLevel.ERROR)
      })
    }
  }

  onProcessExit(serviceId: string, exitCode: number): void {
    const level = exitCode !== 0 ? LogLevel.ERROR : LogLevel.INFO
    this.appendLines(serviceId, `[进程已退出，退出码: ${exitCode}]`, level)
    this.flushBuffer(serviceId)
    this.stopFlushTimer(serviceId)
  }

  subscribe(serviceId: string): void {
    this.subscribers.add(serviceId)
  }

  unsubscribe(serviceId: string): void {
    this.subscribers.delete(serviceId)
  }

  clear(serviceId: string): void {
    const buffer = this.buffers.get(serviceId)
    if (buffer) {
      buffer.lines = []
    }
  }

  private decodeBuffer(chunk: Buffer): string {
    try {
      return chunk.toString('utf-8')
    } catch {
      try {
        const decoder = iconvLite.getDecoder('gbk')
        return decoder.write(chunk)
      } catch {
        return chunk.toString('binary')
      }
    }
  }

  private appendLines(serviceId: string, text: string, defaultLevel: LogLevel): void {
    const buffer = this.buffers.get(serviceId)
    if (!buffer) return

    const lines = text.split(/\r?\n/).filter(l => l.length > 0)
    for (const line of lines) {
      const level = this.detectLogLevel(line) || defaultLevel
      buffer.lines.push({
        content: line,
        level,
        timestamp: Date.now()
      })
    }

    if (buffer.lines.length > this.MAX_LINES) {
      buffer.lines = buffer.lines.slice(buffer.lines.length - this.MAX_LINES)
    }
  }

  private detectLogLevel(line: string): LogLevel | null {
    const upper = line.toUpperCase()
    if (/\b(ERROR|FATAL|EXCEPTION|SEVERE)\b/.test(upper)) return LogLevel.ERROR
    if (/\b(WARN|WARNING)\b/.test(upper)) return LogLevel.WARN
    if (/\b(INFO)\b/.test(upper)) return LogLevel.INFO
    if (/\b(DEBUG|TRACE|FINE)\b/.test(upper)) return LogLevel.DEBUG
    return null
  }

  private startFlushTimer(serviceId: string): void {
    const buffer = this.buffers.get(serviceId)
    if (!buffer || buffer.timerId) return

    buffer.timerId = setInterval(() => {
      this.flushBuffer(serviceId)
    }, this.BATCH_INTERVAL)
  }

  private stopFlushTimer(serviceId: string): void {
    const buffer = this.buffers.get(serviceId)
    if (buffer?.timerId) {
      clearInterval(buffer.timerId)
      buffer.timerId = null
    }
  }

  private flushBuffer(serviceId: string): void {
    if (!this.subscribers.has(serviceId)) return
    const buffer = this.buffers.get(serviceId)
    if (!buffer || buffer.lines.length === 0) return

    const event: LogDataEvent = {
      serviceId,
      lines: buffer.lines.splice(0, buffer.lines.length)
    }

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('log:data', event)
    }
  }
}