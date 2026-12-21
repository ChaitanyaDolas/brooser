import { Menu, WebContents, WebContentsView } from 'electron'
import { browserContext, type DevToolsDockPosition, type Tab } from '../browser/browser-context'
import { createDevToolsHeader } from './devtools-header'
import { createDevToolsResizeHandle } from './resize-handle'
import { updateBrowserViewBounds } from '../browser/browser-layout'
import { sendBrowserState } from '../browser/browser-state'
import { endDevToolsResize, getDevToolsResizeState } from './devtools-resize'

const DEVTOOLS_MIN_SIZE = 250
const DEVTOOLS_MAX_SIZE = 900
const TOOLBAR_HEIGHT = 112
const isMac = process.platform === 'darwin'

export function applyVisibility(): void {
  const { tabs, activeTabId } = browserContext
  for (const tab of tabs.values()) {
    const active = tab.id === activeTabId

    tab.view.setVisible(active)
    tab.devtools?.setVisible(active)
    tab.devtoolsHeader?.setVisible(active)
    tab.resizeHandle?.setVisible(active)
  }
}

export function openDevTools(id: number | null = browserContext.activeTabId): void {
  const { mainWindow, tabs } = browserContext
  if (id === null || !mainWindow) return

  const tab = tabs.get(id)
  if (!tab || tab.devtools) return

  const devtools = new WebContentsView()
  const devtoolsHeader = createDevToolsHeader(id)
  const resizeHandle = createDevToolsResizeHandle(id)

  tab.devtools = devtools
  tab.devtoolsHeader = devtoolsHeader
  tab.resizeHandle = resizeHandle

  if (!tab.devtoolsDockPosition) {
    tab.devtoolsDockPosition = 'right'
  }

  mainWindow.contentView.addChildView(devtools)
  mainWindow.contentView.addChildView(devtoolsHeader)
  mainWindow.contentView.addChildView(resizeHandle)

  attachDevToolsShortcut(devtools.webContents, id)

  tab.view.webContents.setDevToolsWebContents(devtools.webContents)
  tab.view.webContents.openDevTools({ mode: 'detach' })

  updateBrowserViewBounds()
  applyVisibility()
  sendBrowserState()
}

export function closeDevTools(id: number | null = browserContext.activeTabId): void {
  const { tabs } = browserContext
  if (id === null) return

  const tab = tabs.get(id)
  if (!tab?.devtools) return

  tab.view.webContents.closeDevTools()

  removeDevToolsView(tab)
}

export function removeDevToolsView(tab: Tab): void {
  const { mainWindow } = browserContext
  const devtools = tab.devtools
  const header = tab.devtoolsHeader
  const resizeHandle = tab.resizeHandle

  if (!devtools) return

  tab.devtools = null
  tab.devtoolsHeader = null
  tab.resizeHandle = null

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.contentView.removeChildView(devtools)

    if (header) {
      mainWindow.contentView.removeChildView(header)
    }

    if (resizeHandle) {
      mainWindow.contentView.removeChildView(resizeHandle)
    }
  }

  if (!devtools.webContents.isDestroyed()) {
    devtools.webContents.close()
  }

  if (header && !header.webContents.isDestroyed()) {
    header.webContents.close()
  }

  if (resizeHandle && !resizeHandle.webContents.isDestroyed()) {
    resizeHandle.webContents.close()
  }

  endDevToolsResize()

  updateBrowserViewBounds()
  sendBrowserState()
}

export function setDevToolsDockPosition(id: number, position: DevToolsDockPosition): void {
  const { tabs } = browserContext
  const tab = tabs.get(id)

  if (!tab || !tab.devtools) return

  tab.devtoolsDockPosition = position

  updateBrowserViewBounds()
  sendBrowserState()
}

// F12, Ctrl+Shift+I, Cmd+Option+I
export function attachDevToolsShortcut(contents: WebContents, id: number): void {
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return

    const mod = isMac ? input.meta : input.control
    const isF12 = input.key === 'F12'
    const isInspect = mod && input.code === 'KeyI' && (input.shift || (isMac && input.alt))

    if (isF12 || isInspect) {
      event.preventDefault()
      openDevTools(id)
    }
  })
}

export function updateDevToolsResize(point: number): void {
  const { tabs } = browserContext
  const state = getDevToolsResizeState()
  const mainWindow = browserContext.mainWindow

  if (!state || !mainWindow) return

  const { id, startSize, startPoint, position } = state
  const tab = tabs.get(id)

  if (!tab || !tab.devtools) return

  const isSideDock = position === 'left' || position === 'right'
  const delta = point - startPoint

  let newSize = startSize

  if (position === 'right' || position === 'bottom') {
    newSize -= delta
  } else {
    newSize += delta
  }

  const { width, height } = mainWindow.getContentBounds()

  const maxSize = isSideDock ? Math.floor(width * 0.7) : Math.floor((height - TOOLBAR_HEIGHT) * 0.7)

  tab.devtoolsSize = Math.max(
    DEVTOOLS_MIN_SIZE,
    Math.min(newSize, Math.min(DEVTOOLS_MAX_SIZE, maxSize))
  )

  updateBrowserViewBounds()
}

export function showDevToolsMenu(id: number): void {
  const { mainWindow, tabs } = browserContext
  const tab = tabs.get(id)

  if (!tab || !mainWindow) return

  const positions: {
    label: string
    value: DevToolsDockPosition
  }[] = [
    { label: 'Right', value: 'right' },
    { label: 'Left', value: 'left' },
    { label: 'Bottom', value: 'bottom' },
    { label: 'Top', value: 'top' }
  ]

  Menu.buildFromTemplate([
    {
      label: 'Dock side',
      submenu: positions.map(({ label, value }) => ({
        label,
        type: 'radio' as const,
        checked: tab.devtoolsDockPosition === value,
        click: () => setDevToolsDockPosition(id, value)
      }))
    }
  ]).popup({ window: mainWindow })
}
