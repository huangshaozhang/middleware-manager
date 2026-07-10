import { ipcMain, dialog } from 'electron'

export function registerDialogHandlers() {
  ipcMain.handle('dialog:showOpenDialog', async (_event, options) => {
    const result = await dialog.showOpenDialog({
      ...options,
      properties: options.properties || ['openFile']
    })
    return result
  })

  ipcMain.handle('dialog:showSaveDialog', async (_event, options) => {
    const result = await dialog.showSaveDialog(options)
    return result
  })
}
