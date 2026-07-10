import type { AppConfig } from '../../src/types/service'

type MigrationFn = (config: any) => any

interface MigrationEntry {
  fromVersion: string
  toVersion: string
  migrate: MigrationFn
}

const migrations: MigrationEntry[] = [
  {
    fromVersion: '1.0',
    toVersion: '2.0',
    migrate: migrateV1ToV2
  }
]

export function runMigrations(config: any): AppConfig {
  let current = config
  let version = current.version || '1.0'

  for (const entry of migrations) {
    if (version === entry.fromVersion) {
      current = entry.migrate(current)
      current.version = entry.toVersion
      version = entry.toVersion
    }
  }

  return current as AppConfig
}

function migrateV1ToV2(config: any): any {
  const result = { ...config }

  if (Array.isArray(result.services)) {
    result.services = result.services.map((svc: any) => {
      if (svc.startCommand !== undefined) {
        return svc
      }

      const migrated = { ...svc }

      if (migrated.executablePath !== undefined) {
        const args = migrated.startupArgs
        migrated.startCommand = args && args.trim()
          ? `${migrated.executablePath} ${args.trim()}`
          : migrated.executablePath
      } else {
        migrated.startCommand = ''
      }

      delete migrated.executablePath
      delete migrated.startupArgs

      return migrated
    })
  }

  return result
}