import { ipcMain } from 'electron'
import { getActiveContents, getBrowserState } from './browser/browser-state'
import { normalizeUrl } from './browser/navigation'
import { downloadsPageUrl } from './download-page'
import { activateTab, closeTab, createTab } from './tabs/tab-manager'
import { closeDevTools, openDevTools } from './devtools/devtools-manager'
import { showAppMenu } from './menus/app-menu'
import { LANDING_URL } from './landing'
import { historyPageUrl } from './history'
import { registerSuggestions } from './suggestions'

const HOME_URL = LANDING_URL

export function registerIpcHandlers(): void {
  ipcMain.handle('browser:back', () => {
    const history = getActiveContents()?.navigationHistory

    if (history?.canGoBack()) {
      history.goBack()
    }
  })

  ipcMain.handle('browser:forward', () => {
    const history = getActiveContents()?.navigationHistory

    if (history?.canGoForward()) {
      history.goForward()
    }
  })

  ipcMain.handle('browser:reload', () => {
    getActiveContents()?.reload()
  })

  ipcMain.handle('browser:get-state', () => {
    return getBrowserState()
  })

  ipcMain.handle('browser:navigate', async (_, input: string) => {
    const contents = getActiveContents()
    if (!contents) return false

    if (input === 'brooser://home') {
      await contents.loadURL(LANDING_URL)
      return true
    }

    if (input === 'brooser://downloads') {
      await contents.loadURL(downloadsPageUrl())
      return true
    }

    if (input === 'brooser://history') {
      await contents.loadURL(historyPageUrl())
      return true
    }

    const url = normalizeUrl(input)
    if (!url) return false

    await contents.loadURL(url)

    return true
  })

  ipcMain.handle('tabs:create', () => {
    createTab(HOME_URL)
  })

  ipcMain.handle('tabs:switch', (_, id: number) => {
    activateTab(id)
  })

  ipcMain.handle('tabs:close', (_, id: number) => {
    closeTab(id)
  })

  ipcMain.handle('devtools:open', () => {
    openDevTools()
  })

  ipcMain.handle('devtools:close', () => {
    closeDevTools()
  })

  ipcMain.handle('menu:show', () => {
    showAppMenu()
  })

  registerSuggestions()
}
