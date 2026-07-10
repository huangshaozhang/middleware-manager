import { writeFileSync, readFileSync, existsSync, renameSync, unlinkSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'

export class FileService {
  private basePath: string

  constructor(basePath: string) {
    this.basePath = basePath
    if (!existsSync(basePath)) {
      mkdirSync(basePath, { recursive: true })
    }
  }

  getBasePath(): string {
    return this.basePath
  }

  readTextFile(relativePath: string): string | null {
    const fullPath = join(this.basePath, relativePath)
    if (!existsSync(fullPath)) return null
    return readFileSync(fullPath, 'utf-8')
  }

  writeTextFileAtomic(relativePath: string, content: string): boolean {
    const fullPath = join(this.basePath, relativePath)
    const tmpPath = fullPath + '.tmp'
    try {
      mkdirSync(dirname(fullPath), { recursive: true })
      writeFileSync(tmpPath, content, 'utf-8')
      renameSync(tmpPath, fullPath)
      return true
    } catch (err) {
      try { unlinkSync(tmpPath) } catch {}
      return false
    }
  }

  backupFile(relativePath: string): boolean {
    const fullPath = join(this.basePath, relativePath)
    if (!existsSync(fullPath)) return false
    const bakPath = fullPath + '.bak'
    try {
      renameSync(fullPath, bakPath)
      return true
    } catch {
      return false
    }
  }

  fileExists(relativePath: string): boolean {
    return existsSync(join(this.basePath, relativePath))
  }

  writeTextFile(relativePath: string, content: string): boolean {
    const fullPath = join(this.basePath, relativePath)
    try {
      mkdirSync(dirname(fullPath), { recursive: true })
      writeFileSync(fullPath, content, 'utf-8')
      return true
    } catch {
      return false
    }
  }
}