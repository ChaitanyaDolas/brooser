import { contextBridge, ipcRenderer } from 'electron'

interface TabInfo {
  id: number
  title: string
  url: string
  loading: boolean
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
}

const browserAPI = {
  navigate: (url: string): Promise<boolean> => ipcRenderer.invoke('browser:navigate', url),
  back: (): Promise<void> => ipcRenderer.invoke('browser:back'),
  forward: (): Promise<void> => ipcRenderer.invoke('browser:forward'),
  reload: (): Promise<void> => ipcRenderer.invoke('browser:reload'),
  getState: (): Promise<BrowserState> => ipcRenderer.invoke('browser:get-state'),

  onStateChange: (callback: (state: BrowserState) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: BrowserState): void => {
      callback(state)
    }

    ipcRenderer.on('browser:state', listener)

    return () => {
      ipcRenderer.removeListener('browser:state', listener)
    }
  },

  newTab: (): Promise<void> => ipcRenderer.invoke('tabs:create'),
  switchTab: (id: number): Promise<void> => ipcRenderer.invoke('tabs:switch', id),
  closeTab: (id: number): Promise<void> => ipcRenderer.invoke('tabs:close', id),

  openDevTools: (): Promise<void> => ipcRenderer.invoke('devtools:open'),
  closeDevTools: () => ipcRenderer.invoke('devtools:close'),

  onDevToolsResize: (callback: (position: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, position: number): void => {
      callback(position)
    }

    ipcRenderer.on('devtools:resize', listener)

    return () => {
      ipcRenderer.removeListener('devtools:resize', listener)
    }
  },

  showMenu: (): Promise<void> => ipcRenderer.invoke('menu:show'),

  suggest: (q: string, x: number, width: number) =>
    ipcRenderer.invoke('suggest:query', q, x, width),
  highlightSuggestion: (i: number) => ipcRenderer.invoke('suggest:highlight', i),
  hideSuggestions: () => ipcRenderer.invoke('suggest:hide')
}

contextBridge.exposeInMainWorld('browserAPI', browserAPI)
