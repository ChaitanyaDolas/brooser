// src/main/suggestions.ts
import { ipcMain, net, WebContentsView } from 'electron'
import { browserContext } from './browser/browser-context'
import { getActiveContents } from './browser/browser-state'
import { getVisits } from './history'
import { getBookmarks } from './library'

interface Suggestion {
  type: 'history' | 'bookmark' | 'search'
  text: string
  url: string
}

export const suggestionSettings = { online: true }

let view: WebContentsView | null = null
let ready: Promise<void>
let items: Suggestion[] = []
let latest = 0

const HTML = `<style>
body{margin:0;padding:6px;background:#28292d;color:#e8eaed;font:13px system-ui;overflow:hidden;user-select:none}
div{display:flex;gap:10px;align-items:center;height:38px;padding:0 10px;border-radius:8px;cursor:pointer;white-space:nowrap}
div:hover,.on{background:#3c3d43}b{width:16px;color:#9aa0a6;font-weight:400}
span{overflow:hidden;text-overflow:ellipsis}small{color:#8ab4f8;overflow:hidden;text-overflow:ellipsis;flex:1}
</style><main></main><script>
const icons={history:'↺',bookmark:'★',search:'⌕'}
function render(list){
  const main=document.querySelector('main'); main.textContent=''
  list.forEach((s,i)=>{
    const row=document.createElement('div'), b=document.createElement('b'), t=document.createElement('span'), u=document.createElement('small')
    b.textContent=icons[s.type]; t.textContent=s.text; u.textContent=s.type==='search'?'':s.url
    row.onmousedown=()=>location.href='brooser-pick://x?i='+i
    row.append(b,t,u); main.append(row)
  })
}
function highlight(i){document.querySelectorAll('main div').forEach((r,n)=>r.classList.toggle('on',n===i))}
</script>`

function getView(): WebContentsView {
  if (view && !view.webContents.isDestroyed()) return view

  view = new WebContentsView()
  view.setBorderRadius(12)
  view.webContents.on('will-navigate', (event, url) => {
    event.preventDefault()
    const picked = items[Number(new URL(url).searchParams.get('i'))]
    hide()
    if (picked) void getActiveContents()?.loadURL(picked.url)
  })
  ready = view.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(HTML)}`)
  return view
}

function hide(): void {
  latest++
  view?.setVisible(false)
}

function localMatches(query: string): Suggestion[] {
  const q = query.toLowerCase()
  const match = (v: { title: string; url: string }): boolean =>
    `${v.title} ${v.url}`.toLowerCase().includes(q)

  const saved: Suggestion[] = getBookmarks()
    .filter(match)
    .map((b) => ({ type: 'bookmark', text: b.title, url: b.url }))
  const visited: Suggestion[] = getVisits()
    .filter((v) => match(v) && !saved.some((s) => s.url === v.url))
    .sort((a, b) => b.count - a.count)
    .map((v) => ({ type: 'history', text: v.title, url: v.url }))

  return [...saved, ...visited].slice(0, 4)
}

async function searchMatches(query: string): Promise<Suggestion[]> {
  // Never send things that look like addresses to the search provider
  if (!suggestionSettings.online || (!/\s/.test(query) && /[./:]/.test(query))) return []
  try {
    const response = await net.fetch(
      `https://suggestqueries.google.com/complete/search?client=firefox&oe=utf-8&q=${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(1000) }
    )
    const [, words] = (await response.json()) as [string, string[]]
    return words.slice(0, 5).map((text) => ({
      type: 'search',
      text,
      url: `https://www.google.com/search?q=${encodeURIComponent(text)}`
    }))
  } catch {
    return []
  }
}

export function registerSuggestions(): void {
  ipcMain.handle('suggest:query', async (_, query: string, x: number, width: number) => {
    const request = ++latest
    const text = query.trim()
    const found = text ? [...localMatches(text), ...(await searchMatches(text))] : []
    const window = browserContext.mainWindow
    if (request !== latest || !window) return []

    items = found
    if (!items.length) {
      view?.setVisible(false)
      return []
    }

    const dropdown = getView()
    await ready
    if (request !== latest) return []

    await dropdown.webContents.executeJavaScript(`render(${JSON.stringify(items)})`)
    window.contentView.addChildView(dropdown) // moves it above the page
    dropdown.setBounds({
      x: Math.round(x),
      y: 86,
      width: Math.round(width),
      height: items.length * 38 + 12
    })
    dropdown.setVisible(true)
    return items
  })

  ipcMain.handle('suggest:highlight', (_, index: number) => {
    void view?.webContents.executeJavaScript(`highlight(${Number(index)})`)
  })

  ipcMain.handle('suggest:hide', hide)
}
