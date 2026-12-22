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
  downloadProgress: null
}

interface Suggestion {
  type: 'history' | 'bookmark' | 'search'
  text: string
  url: string
}

interface Window {
  browserAPI: {
    navigate: (url: string) => Promise<boolean>
    back: () => Promise<void>
    forward: () => Promise<void>
    reload: () => Promise<void>
    getState: () => Promise<BrowserState>
    onStateChange: (callback: (state: BrowserState) => void) => () => void
    newTab: () => Promise<void>
    switchTab: (id: number) => Promise<void>
    closeTab: (id: number) => Promise<void>
    openDevTools: () => Promise<void>
    closeDevTools: () => Promise<void>
    showMenu: () => Promise<void>
    suggest: (q: string, x: number, width: number) => Promise<Suggestion[]>
    highlightSuggestion: (i: number) => Promise<void>
    hideSuggestions: () => Promise<void>
  }
}
