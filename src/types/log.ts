export enum LogLevel {
  ERROR = 'ERROR',
  WARN = 'WARN',
  INFO = 'INFO',
  DEBUG = 'DEBUG'
}

export interface LogEntry {
  content: string
  level: LogLevel
  timestamp: number
}

export interface LogSubscribeRequest {
  serviceId: string
}

export interface LogDataEvent {
  serviceId: string
  lines: Array<{
    content: string
    level: LogLevel
    timestamp: number
  }>
}

export interface LogUnsubscribeRequest {
  serviceId: string
}

export interface LogUnsubscribeResponse {
  success: boolean
}

export interface LogClearRequest {
  serviceId: string
}

export interface LogClearResponse {
  success: boolean
}