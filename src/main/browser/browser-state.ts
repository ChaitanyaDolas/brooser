import { WebContents } from 'electron'
import { browserContext } from './browser-context'
import { displayUrl } from './navigation'
import { getDownloadProgress } from '../library'

interface TabInfo {
  id: number
  title: string
  url: string
  loading: boolean
  favicon?: string
}

interface BrowserState {
  tabs: TabInfo[]
  activeTabId: number | null
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  devtoolsOpen: boolean
  downloadProgress: number | null
}

export function getActiveContents(): WebContents | null {
  const { activeTabId, tabs } = browserContext

  if (activeTabId === null) return null

  return tabs.get(activeTabId)?.view.webContents ?? null
}

export function getBrowserState(): BrowserState {
  const { tabs, activeTabId } = browserContext

  const tabInfos: TabInfo[] = [...tabs.values()]
    .filter(({ view }) => !view.webContents.isDestroyed())
    .map(({ id, view, favicon }) => ({
      id,
      favicon,
      title: view.webContents.getTitle() || 'New Tab',
      url: displayUrl(view.webContents.getURL()),
      loading: view.webContents.isLoading()
    }))

  const contents = getActiveContents()

  return {
    tabs: tabInfos,
    activeTabId,
    url: displayUrl(contents?.getURL() ?? ''),
    title: contents?.getTitle() ?? 'New Tab',
    loading: contents?.isLoading() ?? false,
    canGoBack: contents?.navigationHistory.canGoBack() ?? false,
    canGoForward: contents?.navigationHistory.canGoForward() ?? false,
    devtoolsOpen: activeTabId !== null && tabs.get(activeTabId)?.devtools != null,
    downloadProgress: getDownloadProgress()
  }
}

export function sendBrowserState(): void {
  const mainWindow = browserContext.mainWindow

  if (!mainWindow || mainWindow.isDestroyed()) return

  mainWindow.webContents.send('browser:state', getBrowserState())
}
