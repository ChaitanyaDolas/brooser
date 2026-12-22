import { Menu, WebContentsView } from 'electron'
import { browserContext } from '../browser/browser-context'
import { sendBrowserState } from '../browser/browser-state'
import { LANDING_URL } from '../landing'
import {
  applyVisibility,
  attachDevToolsShortcut,
  openDevTools,
  removeDevToolsView
} from '../devtools/devtools-manager'
import { updateBrowserViewBounds } from '../browser/browser-layout'
import { normalizeUrl } from '../browser/navigation'
import { trackHistory } from '../history'

const DEVTOOLS_WIDTH = 420
const HOME_URL = LANDING_URL

export function createTab(url: string = HOME_URL): void {
  const mainWindow = browserContext.mainWindow
  if (!mainWindow) return

  const id = browserContext.nextTabId++

  const view = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const contents = view.webContents
  trackHistory(contents)
  contents.on('did-start-loading', sendBrowserState)
  contents.on('did-stop-loading', sendBrowserState)
  contents.on('did-navigate', sendBrowserState)
  contents.on('did-navigate-in-page', sendBrowserState)
  contents.on('page-title-updated', sendBrowserState)
  contents.on('page-favicon-updated', (_event, favicons) => {
    const tab = browserContext.tabs.get(id)
    if (!tab) return
    tab.favicon = favicons[0]
    sendBrowserState()
  })
  contents.on('did-start-navigation', (details) => {
    if (!details.isMainFrame || details.isSameDocument) return
    const tab = browserContext.tabs.get(id)
    if (tab) tab.favicon = undefined
  })
  contents.on('devtools-closed', () => {
    const tab = browserContext.tabs.get(id)
    if (tab) removeDevToolsView(tab)
  })

  contents.on('context-menu', (_event, params) => {
    Menu.buildFromTemplate([
      { label: 'Reload', click: () => contents.reload() },
      { type: 'separator' },
      {
        label: 'Inspect Element',
        click: () => {
          openDevTools(id)
          contents.inspectElement(params.x, params.y)
        }
      }
    ]).popup({ window: mainWindow ?? undefined })
  })

  attachDevToolsShortcut(contents, id)

  // Links that open a new window (target="_blank", window.open) become new tabs.
  contents.setWindowOpenHandler(({ url: targetUrl }) => {
    const normalized = normalizeUrl(targetUrl)
    if (normalized) createTab(normalized)
    return { action: 'deny' }
  })

  browserContext.tabs.set(id, {
    id,
    view,
    devtools: null,
    devtoolsHeader: null,
    devtoolsDockPosition: 'right',
    devtoolsSize: DEVTOOLS_WIDTH,
    resizeHandle: null
  })
  mainWindow.contentView.addChildView(view)

  updateBrowserViewBounds()
  activateTab(id)

  contents.loadURL(url).catch((error) => {
    console.error('Failed to load', url, error)
  })
}

export function closeTab(id: number): void {
  const tab = browserContext.tabs.get(id)
  const mainWindow = browserContext.mainWindow
  if (!tab || !mainWindow) return

  const index = [...browserContext.tabs.keys()].indexOf(id)

  removeDevToolsView(tab)
  mainWindow.contentView.removeChildView(tab.view)
  browserContext.tabs.delete(id)

  tab.view.webContents.close()

  // Closing the last tab closes the window, like Chrome.
  if (browserContext.tabs.size === 0) {
    browserContext.activeTabId = null
    mainWindow.close()
    return
  }

  if (browserContext.activeTabId === id) {
    const remaining = [...browserContext.tabs.keys()]
    activateTab(remaining[Math.min(index, remaining.length - 1)])
  } else {
    sendBrowserState()
  }
}

export function activateTab(id: number): void {
  if (!browserContext.tabs.has(id)) return

  browserContext.activeTabId = id
  applyVisibility()
  sendBrowserState()
}
