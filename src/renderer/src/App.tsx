import { useEffect, useState } from 'react'
import './assets/main.css'

function App(): React.JSX.Element {
  const [url, setUrl] = useState('')
  const [browserState, setBrowserState] = useState<BrowserState>({
    tabs: [],
    activeTabId: null,
    url: '',
    title: 'New Tab',
    loading: true,
    canGoBack: false,
    canGoForward: false,
    devtoolsOpen: false,
    downloadProgress: null
  })

  useEffect(() => {
    if (navigator.userAgent.includes('Mac')) {
      document.body.classList.add('platform-mac')
    }
  }, [])

  useEffect(() => {
    let shown = ''
    const unsubscribe = window.browserAPI.onStateChange((state) => {
      setBrowserState(state)
      const key = `${state.activeTabId} ${state.url}`
      if (key !== shown) {
        shown = key
        setUrl(state.url)
      }
    })

    void window.browserAPI.getState().then(setBrowserState)

    return unsubscribe
  }, [])

  const navigate = async (value: string): Promise<void> => {
    if (!value.trim()) return

    try {
      const success = await window.browserAPI.navigate(value)

      if (!success) {
        console.error('Invalid URL')
      }
    } catch (error) {
      console.error('Navigation failed:', error)
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    void navigate(url)
  }

  return (
    <div className="browser">
      <header className="browser-header">
        <div className="browser-tabs">
          {browserState.tabs.map((tab) => (
            <div
              key={tab.id}
              className={`browser-tab ${tab.id === browserState.activeTabId ? 'active' : ''}`}
              title={tab.title}
              onClick={() => void window.browserAPI.switchTab(tab.id)}
            >
              <span className="tab-icon">{tab.loading ? '⏳' : '🌐'}</span>
              <span className="tab-title">{tab.title || 'New Tab'}</span>
              <button
                className="tab-close"
                title="Close tab"
                onClick={(event) => {
                  event.stopPropagation()
                  void window.browserAPI.closeTab(tab.id)
                }}
              >
                ×
              </button>
            </div>
          ))}

          <button
            className="new-tab"
            title="New tab"
            onClick={() => void window.browserAPI.newTab()}
          >
            +
          </button>
        </div>

        <div className="browser-toolbar">
          <div className="navigation-buttons">
            <button
              className="nav-button"
              title="Back"
              disabled={!browserState.canGoBack}
              onClick={() => void window.browserAPI.back()}
            >
              <svg viewBox="0 0 24 24">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>

            <button
              className="nav-button"
              title="Forward"
              disabled={!browserState.canGoForward}
              onClick={() => void window.browserAPI.forward()}
            >
              <svg viewBox="0 0 24 24">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>

            <button
              className="nav-button"
              title="Reload"
              onClick={() => void window.browserAPI.reload()}
            >
              <svg viewBox="0 0 24 24">
                {browserState.loading ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <>
                    <path d="M20 11a8 8 0 0 0-14-5L4 8" />
                    <path d="M4 4v4h4" />
                    <path d="M4 13a8 8 0 0 0 14 5l2-2" />
                    <path d="M20 20v-4h-4" />
                  </>
                )}
              </svg>
            </button>

            <button
              className="nav-button"
              title="Home"
              onClick={() => void navigate('brooser://home')}
            >
              <svg viewBox="0 0 24 24">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9v12h14V9" />
                <path d="M9 21v-7h6v7" />
              </svg>
            </button>
          </div>

          <form className="address-form" onSubmit={handleSubmit}>
            <span className="secure-icon">🔒</span>

            <input
              type="text"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Search or enter website address"
            />

            <button type="submit">Go</button>
          </form>

          {browserState.downloadProgress !== null && (
            <button
              className="menu-button"
              title={
                browserState.downloadProgress < 0
                  ? 'Downloading…'
                  : `Downloading ${browserState.downloadProgress}%`
              }
              onClick={async () => {
                await window.browserAPI.newTab()
                await window.browserAPI.navigate('brooser://downloads')
              }}
            >
              <span style={{ fontSize: 12 }}>
                ↓{browserState.downloadProgress >= 0 && `${browserState.downloadProgress}%`}
              </span>
            </button>
          )}

          <button
            className="menu-button"
            title="Menu"
            onClick={() => void window.browserAPI.showMenu()}
          >
            ⋮
          </button>
        </div>
      </header>
    </div>
  )
}

export default App
