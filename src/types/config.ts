export interface ConfigExportResponse {
  filePath: string
}

export interface ConfigImportRequest {
  filePath: string
}

export interface ConfigImportResponse {
  importedCount: number
  skippedCount: number
}

export interface IpcError {
  code: string
  message: string
}