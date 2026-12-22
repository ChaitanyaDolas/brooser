import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  EllipsisVertical,
  Globe,
  House,
  LoaderCircle,
  Lock,
  Plus,
  RotateCw,
  Search,
  X
} from 'lucide-react'
import './assets/main.css'

const spring = { type: 'spring', stiffness: 500, damping: 36 } as const
const press = { whileTap: { scale: 0.86 }, transition: spring }

function TabIcon({ src }: { src?: string }): React.JSX.Element {
  const [failed, setFailed] = useState<string>()

  if (!src || src === failed) return <Globe />

  return <img src={src} alt="" draggable={false} onError={() => setFailed(src)} />
}

function App(): React.JSX.Element {
  const [url, setUrl] = useState('')
  const [items, setItems] = useState<Suggestion[]>([])
  const [selected, setSelected] = useState(-1)
  const typed = useRef('')
  const request = useRef(0)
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
      if (!success) console.error('Invalid URL')
    } catch (error) {
      console.error('Navigation failed:', error)
    }
  }

  const closeSuggestions = (): void => {
    request.current++
    setItems([])
    setSelected(-1)
    void window.browserAPI.hideSuggestions()
  }

  const suggest = async (value: string, input: HTMLInputElement): Promise<void> => {
    typed.current = value
    setUrl(value)
    setSelected(-1)
    const current = ++request.current
    const { x, width } = input.form!.getBoundingClientRect()
    const found = await window.browserAPI.suggest(value, x, width)
    if (current === request.current) setItems(found)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Escape') return closeSuggestions()
    if (!items.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return

    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    // -1 means "back to what was typed"
    const next = ((selected + 1 + step + items.length + 1) % (items.length + 1)) - 1
    const item = items[next]
    setSelected(next)
    setUrl(!item ? typed.current : item.type === 'search' ? item.text : item.url)
    void window.browserAPI.highlightSuggestion(next)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const target = items[selected]?.url ?? url
    closeSuggestions()
    ;(document.activeElement as HTMLElement | null)?.blur()
    void navigate(target)
  }

  const AddressIcon = url.startsWith('https://') ? Lock : Search
  const progress = browserState.downloadProgress

  return (
    <MotionConfig reducedMotion="user">
      <div className="browser">
        <header className="browser-header">
          <div className="browser-tabs">
            <AnimatePresence initial={false} mode="popLayout">
              {browserState.tabs.map((tab) => {
                const active = tab.id === browserState.activeTabId

                return (
                  <motion.div
                    key={tab.id}
                    layout="position"
                    initial={{ opacity: 0, scale: 0.85, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={spring}
                    className={`browser-tab ${active ? 'active' : ''}`}
                    title={tab.title}
                    onClick={() => void window.browserAPI.switchTab(tab.id)}
                  >
                    {active && (
                      <motion.span layoutId="active-tab" className="tab-pill" transition={spring} />
                    )}
                    <span className="tab-icon">
                      {tab.loading ? (
                        <LoaderCircle className="spin" />
                      ) : (
                        <TabIcon src={tab.favicon} />
                      )}
                    </span>
                    <span className="tab-title">{tab.title || 'New Tab'}</span>
                    <button
                      className="tab-close"
                      title="Close tab"
                      onClick={(event) => {
                        event.stopPropagation()
                        void window.browserAPI.closeTab(tab.id)
                      }}
                    >
                      <X />
                    </button>
                  </motion.div>
                )
              })}
            </AnimatePresence>

            <motion.button
              {...press}
              layout="position"
              className="icon-button new-tab"
              title="New tab"
              onClick={() => void window.browserAPI.newTab()}
            >
              <Plus />
            </motion.button>
          </div>

          <div className="browser-toolbar">
            <div className="navigation-buttons">
              <motion.button
                {...press}
                className="icon-button back"
                title="Back"
                disabled={!browserState.canGoBack}
                onClick={() => void window.browserAPI.back()}
              >
                <ArrowLeft />
              </motion.button>

              <motion.button
                {...press}
                className="icon-button forward"
                title="Forward"
                disabled={!browserState.canGoForward}
                onClick={() => void window.browserAPI.forward()}
              >
                <ArrowRight />
              </motion.button>

              <motion.button
                {...press}
                className="icon-button reload"
                title="Reload"
                onClick={() => void window.browserAPI.reload()}
              >
                {browserState.loading ? <X /> : <RotateCw />}
              </motion.button>

              <motion.button
                {...press}
                className="icon-button"
                title="Home"
                onClick={() => void navigate('brooser://home')}
              >
                <House />
              </motion.button>
            </div>

            <form className="address-form" onSubmit={handleSubmit}>
              <AddressIcon className="address-icon" />
              <input
                type="text"
                value={url}
                spellCheck={false}
                onFocus={(event) => event.target.select()}
                onChange={(event) => void suggest(event.target.value, event.target)}
                onKeyDown={handleKeyDown}
                onBlur={closeSuggestions}
                placeholder="Search or enter website address"
              />
              <motion.button {...press} type="submit" className="go-button" title="Go">
                <ArrowRight />
              </motion.button>
              {browserState.loading && <span className="load-bar" />}
            </form>

            <AnimatePresence>
              {progress !== null && (
                <motion.button
                  {...press}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  className="icon-button download"
                  title={progress < 0 ? 'Downloading…' : `Downloading ${progress}%`}
                  onClick={async () => {
                    await window.browserAPI.newTab()
                    await window.browserAPI.navigate('brooser://downloads')
                  }}
                >
                  <Download />
                  {progress >= 0 && <small>{progress}%</small>}
                </motion.button>
              )}
            </AnimatePresence>

            <motion.button
              {...press}
              className="icon-button"
              title="Menu"
              onClick={() => void window.browserAPI.showMenu()}
            >
              <EllipsisVertical />
            </motion.button>
          </div>
        </header>
      </div>
    </MotionConfig>
  )
}

export default App
