import { app } from 'electron'
import type { AppInfo } from '../shared/types'
import { getDatabasePath } from './db'

export function getAppInfo(): AppInfo {
  return {
    version: app.getVersion(),
    platform: process.platform,
    databasePath: getDatabasePath(),
  }
}
