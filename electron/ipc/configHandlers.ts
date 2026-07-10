import { ipcMain, dialog, app } from 'electron'
import { readFileSync, writeFileSync, existsSync, renameSync, unlinkSync } from 'fs'
import { join } from 'path'
import { ConfigRepository } from '../services/ConfigRepository'
import type { AppConfig } from '../../src/types/service'

export function registerConfigHandlers(configRepo: ConfigRepository, _fileService: any) {
  ipcMain.handle('config:export', async () => {
    const result = await dialog.showSaveDialog({
      title: '导出配置',
      defaultPath: 'middleware-config.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })

    if (result.canceled || !result.filePath) {
      return { error: { code: 'CANCELLED', message: '用户取消' } }
    }

    const config = configRepo.getConfig()
    const exportData: AppConfig = {
      version: config.version,
      services: config.services,
      groups: config.groups || []
    }

    const content = JSON.stringify(exportData, null, 2)
    const tmpPath = result.filePath + '.tmp'
    try {
      writeFileSync(tmpPath, content, 'utf-8')
      renameSync(tmpPath, result.filePath)
    } catch {
      try { unlinkSync(tmpPath) } catch {}
      return { error: { code: 'SAVE_FAILED', message: '导出失败' } }
    }

    return { filePath: result.filePath }
  })

  ipcMain.handle('config:import', async (_event, request) => {
    if (!request.filePath || !existsSync(request.filePath)) {
      return { error: { code: 'INVALID_FORMAT', message: '配置文件格式错误' } }
    }

    let content: string
    try {
      content = readFileSync(request.filePath, 'utf-8')
    } catch {
      return { error: { code: 'INVALID_FORMAT', message: '无法读取配置文件' } }
    }

    let imported: AppConfig
    try {
      imported = JSON.parse(content)
      if (!imported.version || !Array.isArray(imported.services)) {
        return { error: { code: 'INVALID_FORMAT', message: '配置文件格式错误，请检查文件内容' } }
      }
    } catch {
      return { error: { code: 'INVALID_FORMAT', message: '配置文件格式错误，请检查文件内容' } }
    }

    const result = configRepo.importConfig(imported)
    return { importedCount: result.importedCount, skippedCount: result.skippedCount }
  })
}
