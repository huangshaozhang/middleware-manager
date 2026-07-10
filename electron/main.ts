import { app, BrowserWindow, dialog } from 'electron'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
import { ConfigRepository } from './services/ConfigRepository'
import { ServiceManager } from './services/ServiceManager'
import { ProcessManager } from './services/ProcessManager'
import { StatusMonitor } from './services/StatusMonitor'
import { LogCollector } from './services/LogCollector'
import { GroupManager } from './services/GroupManager'
import { FileService } from './services/FileService'
import { AuditLogger } from './services/AuditLogger'
import { DependencyResolver } from './services/DependencyResolver'
import { registerServiceHandlers } from './ipc/serviceHandlers'
import { registerProcessHandlers } from './ipc/processHandlers'
import { registerStatusHandlers } from './ipc/statusHandlers'
import { registerLogHandlers } from './ipc/logHandlers'
import { registerGroupHandlers } from './ipc/groupHandlers'
import { registerConfigHandlers } from './ipc/configHandlers'
import { registerDialogHandlers } from './ipc/dialogHandlers'
import { registerDependencyHandlers } from './ipc/dependencyHandlers'

let mainWindow: BrowserWindow | null = null
let configRepository: ConfigRepository
let serviceManager: ServiceManager
let processManager: ProcessManager
let statusMonitor: StatusMonitor
let logCollector: LogCollector
let groupManager: GroupManager
let fileService: FileService
let auditLogger: AuditLogger
let dependencyResolver: DependencyResolver

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: '中间件管理器',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function initServices() {
  const userDataPath = app.getPath('userData')

  fileService = new FileService(userDataPath)
  auditLogger = new AuditLogger(userDataPath)
  configRepository = new ConfigRepository(fileService, auditLogger)
  dependencyResolver = new DependencyResolver(configRepository)
  groupManager = new GroupManager(configRepository, auditLogger)
  serviceManager = new ServiceManager(configRepository, auditLogger, dependencyResolver)
  logCollector = new LogCollector(mainWindow!)
  processManager = new ProcessManager(configRepository, logCollector, auditLogger, dependencyResolver)
  statusMonitor = new StatusMonitor(configRepository, processManager, mainWindow!, auditLogger)

  registerServiceHandlers(serviceManager)
  registerProcessHandlers(processManager)
  registerStatusHandlers(statusMonitor)
  registerLogHandlers(logCollector)
  registerGroupHandlers(groupManager)
  registerConfigHandlers(configRepository, fileService)
  registerDialogHandlers()
  registerDependencyHandlers(dependencyResolver, processManager)

  statusMonitor.start()
}

app.whenReady().then(() => {
  createWindow()
  initServices()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    statusMonitor.stop()
    statusMonitor.saveRuntimeData()
    app.quit()
  }
})

app.on('before-quit', () => {
  statusMonitor.stop()
  statusMonitor.saveRuntimeData()
})
