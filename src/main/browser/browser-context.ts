import type { BrowserWindow, WebContentsView } from 'electron'

export type DevToolsDockPosition = 'right' | 'left' | 'bottom' | 'top'

export interface Tab {
  id: number
  view: WebContentsView
  devtools: WebContentsView | null
  devtoolsHeader: WebContentsView | null
  devtoolsDockPosition: DevToolsDockPosition
  devtoolsSize: number
  resizeHandle: WebContentsView | null
  favicon?: string
}

export interface BrowserContext {
  mainWindow: BrowserWindow | null
  tabs: Map<number, Tab>
  activeTabId: number | null
  nextTabId: number
}

export const browserContext: BrowserContext = {
  mainWindow: null,
  tabs: new Map(),
  activeTabId: null,
  nextTabId: 1
}
