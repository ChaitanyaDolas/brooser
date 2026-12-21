// src/main/downloads-page.ts — the brooser://downloads tab
import { app } from 'electron'
import { writeFileSync } from 'fs'
import { join } from 'path'
import { pathToFileURL } from 'url'

export interface DownloadRow {
  id: string
  name: string
  status: string
  progress: number | null // 0-100, -1 if size unknown, null if not running
  actions: string[]
}

const pagePath = (): string => join(app.getPath('userData'), 'downloads.html')
export const downloadsPageUrl = (): string => pathToFileURL(pagePath()).toString()
export const isDownloadsPage = (url: string): boolean => url === downloadsPageUrl()

const HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Downloads</title>
<style>
  body { margin: 0; padding: 40px 16px; background: #000; color: #f2f2f2; font: 14px system-ui, sans-serif; }
  main { max-width: 720px; margin: auto; }
  h1 { font-weight: 600; margin: 0 0 24px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 16px; margin-bottom: 10px; background: #0d0d0d; border: 1px solid #222; border-radius: 14px; }
  .row:hover { border-color: #3a3a3a; }
  .info { flex: 1; min-width: 200px; overflow-wrap: anywhere; }
  small { display: block; color: #888; margin-top: 4px; }
  .bar { height: 5px; margin-top: 10px; background: #222; border-radius: 3px; overflow: hidden; }
  .bar div { height: 100%; background: #4f8cff; }
  button { display: grid; place-items: center; width: 34px; height: 34px; background: transparent; color: #bbb; border: 0; border-radius: 50%; cursor: pointer; }
  button:hover { background: #222; color: #fff; }
  svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
</head>
<body>
<main><h1>Downloads</h1><div id="list"></div></main>
<script>
  let last = ''
  const icons = {
    'Pause': 'M9 5v14M15 5v14',
    'Resume': 'M7 5l12 7-12 7z',
    'Cancel': 'M6 6l12 12M18 6L6 18',
    'Remove': 'M6 6l12 12M18 6L6 18',
    'Open': 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
    'Show in folder': 'M3 6h6l2 2h10v11H3z',
    'Delete file': 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'
  }
  function render(rows) {
    const json = JSON.stringify(rows)
    if (json === last) return
    last = json
    const list = document.getElementById('list')
    list.textContent = rows.length ? '' : 'No downloads yet'
    for (const d of rows) {
      const row = document.createElement('div')
      row.className = 'row'
      const info = document.createElement('div')
      info.className = 'info'
      info.textContent = d.name
      const status = document.createElement('small')
      status.textContent = d.status
      info.append(status)
      if (d.progress !== null) {
        const bar = document.createElement('div')
        bar.className = 'bar'
        const fill = document.createElement('div')
        fill.style.width = (d.progress < 0 ? 100 : d.progress) + '%'
        fill.style.opacity = d.progress < 0 ? 0.4 : 1
        bar.append(fill)
        info.append(bar)
      }
      row.append(info)
      for (const action of d.actions) {
        const button = document.createElement('button')
        button.title = action
        button.setAttribute('aria-label', action)
        button.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + icons[action] + '"/></svg>'
        button.onclick = () => {
          location.href = 'brooser-dl://action?name=' + encodeURIComponent(action) + '&id=' + encodeURIComponent(d.id)
        }
        row.append(button)
      }
      list.append(row)
    }
  }
</script>
</body>
</html>`

export function initDownloadsPage(
  getRows: () => DownloadRow[],
  runAction: (id: string, action: string) => void
): void {
  writeFileSync(pagePath(), HTML)

  app.on('web-contents-created', (_event, wc) => {
    const refresh = (): void => {
      if (wc.isDestroyed() || !isDownloadsPage(wc.getURL())) return
      wc.executeJavaScript(`render(${JSON.stringify(getRows())})`).catch(() => {})
    }

    let timer: NodeJS.Timeout | undefined
    wc.on('did-finish-load', () => {
      clearInterval(timer)
      refresh()
      timer = setInterval(refresh, 1000)
    })
    wc.once('destroyed', () => clearInterval(timer))

    wc.on('will-navigate', (event, url) => {
      // Only our own page may trigger actions, never a website
      if (!url.startsWith('brooser-dl://') || !isDownloadsPage(wc.getURL())) return
      event.preventDefault()
      const params = new URL(url).searchParams
      runAction(params.get('id') ?? '', params.get('name') ?? '')
      refresh()
    })
  })
}
