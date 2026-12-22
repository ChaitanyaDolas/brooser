import { BrowserWindow } from 'electron'
import { join } from 'path'
import { updateBrowserViewBounds } from './browser-layout'
import { createTab } from '../tabs/tab-manager'
import { browserContext } from './browser-context'
import { is } from '@electron-toolkit/utils'
import { LANDING_URL } from '../landing'
import icon from '../../../resources/icon.png?asset'

const HOME_URL = LANDING_URL
const isMac = process.platform === 'darwin'

export function createWindow(): void {
  browserContext.mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    title: 'Brooser',
    icon,
    autoHideMenuBar: true,
    backgroundColor: '#202124',
    titleBarStyle: 'hidden',
    ...(!isMac
      ? {
          titleBarOverlay: {
            color: '#202124',
            symbolColor: '#e8eaed',
            height: 36
          }
        }
      : {}),
    ...(process.platform === 'linux' ? { icon: join(__dirname, '../../resources/icon.png') } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  browserContext.mainWindow.on('resize', updateBrowserViewBounds)

  browserContext.mainWindow.on('ready-to-show', () => {
    browserContext.mainWindow?.show()
  })

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    browserContext.mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    browserContext.mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  browserContext.mainWindow.on('closed', () => {
    browserContext.mainWindow = null
    browserContext.tabs.clear()
    browserContext.activeTabId = null
  })

  createTab(HOME_URL)
}
