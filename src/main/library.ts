// src/main/library.ts — bookmarks + downloads for the ⋮ menu
import { app, dialog, session, shell } from 'electron'
import type { DownloadItem, MenuItemConstructorOptions, Session, WebContents } from 'electron'
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'fs'
import { join, parse } from 'path'
import { DownloadRow, downloadsPageUrl, initDownloadsPage } from './download-page'

interface Bookmark {
  title: string
  url: string
}

interface Download {
  name: string
  path: string
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted'
  item?: DownloadItem // present only while the download is running
}

interface Options {
  getActiveWebContents: () => WebContents | undefined
  openInNewTab: (url: string) => void
  onDownloadChange: () => void
}

let options: Options
let bookmarks: Bookmark[] = []
let downloads: Download[] = []

const file = (name: string): string => join(app.getPath('userData'), name)

function load<T>(name: string): T[] {
  try {
    return JSON.parse(readFileSync(file(name), 'utf8'))
  } catch {
    return []
  }
}

function save(name: string, data: unknown): void {
  try {
    writeFileSync(file(`${name}.tmp`), JSON.stringify(data, null, 2))
    renameSync(file(`${name}.tmp`), file(name))
  } catch (error) {
    console.error(`Could not save ${name}:`, error)
  }
}

const saveDownloads = (): void =>
  save('downloads.json', downloads.filter((d) => !d.item).slice(0, 50))

// "&" is a mnemonic marker in native menus, so it has to be doubled
const label = (text: string): string =>
  (text.length > 45 ? `${text.slice(0, 45)}…` : text).replace(/&/g, '&&')

function uniquePath(filename: string): string {
  const { name, ext } = parse(filename)
  const dir = app.getPath('downloads')
  const taken = (p: string): boolean =>
    existsSync(p) || downloads.some((d) => d.item && d.path === p)

  let path = join(dir, filename)
  for (let i = 1; taken(path); i++) path = join(dir, `${name} (${i})${ext}`)
  return path
}

function trackDownloads(ses: Session): void {
  ses.on('will-download', (_event, item) => {
    const path = uniquePath(item.getFilename())
    item.setSavePath(path)

    const entry: Download = { name: parse(path).base, path, state: 'progressing', item }
    downloads.unshift(entry)

    item.on('updated', (_e, state) => {
      entry.state = state
      options.onDownloadChange()
    })

    item.once('done', (_e, state) => {
      entry.state = state
      delete entry.item
      saveDownloads()
      options.onDownloadChange()
    })
    options.onDownloadChange()
  })
}

function toggleBookmark(): void {
  const wc = options.getActiveWebContents()
  if (!wc) return

  const url = wc.getURL()
  if (!/^https?:/.test(url)) return

  const exists = bookmarks.some((b) => b.url === url)
  bookmarks = exists
    ? bookmarks.filter((b) => b.url !== url)
    : [...bookmarks, { title: wc.getTitle() || url, url }]
  save('bookmarks.json', bookmarks)
}

function bookmarkMenu(): MenuItemConstructorOptions[] {
  const url = options.getActiveWebContents()?.getURL() ?? ''
  const saved = bookmarks.some((b) => b.url === url)

  return [
    {
      label: saved ? 'Remove bookmark' : 'Bookmark this page',
      accelerator: 'CmdOrCtrl+D',
      enabled: /^https?:/.test(url),
      click: toggleBookmark
    },
    { type: 'separator' },
    ...(bookmarks.length
      ? bookmarks.map((b) => ({
          label: label(b.title),
          click: () => options.openInNewTab(b.url)
        }))
      : [{ label: 'No bookmarks yet', enabled: false }])
  ]
}

function downloadActions(d: Download): MenuItemConstructorOptions[] {
  const { item } = d

  if (item) {
    const paused = item.isPaused() || d.state === 'interrupted'
    return [
      {
        label: paused ? 'Resume' : 'Pause',
        enabled: !paused || item.canResume(),
        click: () => (paused ? item.resume() : item.pause())
      },
      { label: 'Cancel', click: () => item.cancel() }
    ]
  }

  const available = d.state === 'completed' && existsSync(d.path)
  return [
    {
      label: 'Open',
      enabled: available,
      click: async () => {
        const error = await shell.openPath(d.path)
        if (error) dialog.showErrorBox('Could not open file', error)
      }
    },
    { label: 'Show in folder', enabled: available, click: () => shell.showItemInFolder(d.path) }
  ]
}

function downloadStatus(d: Download): string {
  if (!d.item) return d.state === 'completed' ? '' : ` (${d.state})`
  if (d.item.isPaused()) return ' (paused)'
  if (d.state === 'interrupted') return ' (interrupted)'

  const total = d.item.getTotalBytes()
  return total ? ` (${Math.round((d.item.getReceivedBytes() / total) * 100)}%)` : ' (downloading)'
}

function downloadMenu(): MenuItemConstructorOptions[] {
  return [
    { label: 'Show all downloads', click: () => options.openInNewTab(downloadsPageUrl()) },
    { label: 'Open downloads folder', click: () => shell.openPath(app.getPath('downloads')) },
    {
      label: 'Clear list',
      enabled: downloads.some((d) => !d.item),
      click: () => {
        downloads = downloads.filter((d) => d.item)
        saveDownloads()
      }
    },
    { type: 'separator' },
    ...(downloads.length
      ? downloads.slice(0, 10).map((d) => ({
          label: label(d.name) + downloadStatus(d),
          submenu: downloadActions(d)
        }))
      : [{ label: 'No downloads yet', enabled: false }])
  ]
}

function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024
    i++
  }
  return `${i ? bytes.toFixed(1) : bytes} ${units[i]}`
}

function sizeText(d: Download): string {
  if (d.item) {
    const received = formatBytes(d.item.getReceivedBytes())
    const total = d.item.getTotalBytes()
    return total ? `${received} of ${formatBytes(total)}` : `${received} downloaded`
  }
  // Read from disk, so downloads saved earlier get a size too
  if (d.state !== 'completed') return ''
  return existsSync(d.path) ? formatBytes(statSync(d.path).size) : 'file missing'
}

function downloadRows(): DownloadRow[] {
  return downloads.map((d) => {
    let actions: string[]
    if (d.item) {
      const stopped = d.item.isPaused() || d.state === 'interrupted'
      actions = [stopped ? 'Resume' : 'Pause', 'Cancel']
    } else {
      const found = d.state === 'completed' && existsSync(d.path)
      actions = found ? ['Open', 'Show in folder', 'Delete file', 'Remove'] : ['Remove']
    }
    const state = downloadStatus(d).replace(/[ ()]/g, '') || 'completed'
    const status = [sizeText(d), state].filter(Boolean).join(' · ')
    let progress: number | null = null
    if (d.item) {
      const total = d.item.getTotalBytes()
      progress = total ? Math.round((d.item.getReceivedBytes() / total) * 100) : -1
    }
    return { id: d.path, name: d.name, status, progress, actions }
  })
}

function runDownloadAction(id: string, action: string): void {
  const d = downloads.find((entry) => entry.path === id)
  if (!d) return

  if (action === 'Pause') d.item?.pause()
  else if (action === 'Resume') d.item?.resume()
  else if (action === 'Cancel') d.item?.cancel()
  else if (action === 'Open') void shell.openPath(d.path)
  else if (action === 'Show in folder') shell.showItemInFolder(d.path)
  else if (action === 'Delete file' && !d.item) {
    shell
      .trashItem(d.path)
      .then(() => {
        downloads = downloads.filter((entry) => entry !== d)
        saveDownloads()
      })
      .catch((error) => dialog.showErrorBox('Could not delete file', String(error)))
  } else if (action === 'Remove' && !d.item) {
    downloads = downloads.filter((entry) => entry !== d)
    saveDownloads()
  }
}

/** null = nothing downloading, -1 = size unknown, otherwise 0-100 */
export function getDownloadProgress(): number | null {
  const items = downloads.flatMap((d) => (d.item ? [d.item] : []))
  if (!items.length) return null
  if (items.some((i) => !i.getTotalBytes())) return -1
  const total = items.reduce((sum, i) => sum + i.getTotalBytes(), 0)
  const received = items.reduce((sum, i) => sum + i.getReceivedBytes(), 0)
  return Math.round((received / total) * 100)
}

export function getLibraryMenuItems(): MenuItemConstructorOptions[] {
  return [
    { label: 'Bookmarks', submenu: bookmarkMenu() },
    { label: 'Downloads', submenu: downloadMenu() }
  ]
}

/** Call once, after app is ready and BEFORE creating the window. */
export function initLibrary(opts: Options): void {
  options = opts
  bookmarks = load<Bookmark>('bookmarks.json')
  downloads = load<Download>('downloads.json')
  trackDownloads(session.defaultSession)
  initDownloadsPage(downloadRows, runDownloadAction)

  // Ctrl/Cmd+D, whether focus is on the toolbar or on a page
  app.on('web-contents-created', (_event, wc) => {
    wc.on('before-input-event', (event, input) => {
      const mod = process.platform === 'darwin' ? input.meta : input.control
      if (input.type === 'keyDown' && mod && input.key.toLowerCase() === 'd') {
        event.preventDefault()
        toggleBookmark()
      }
    })
  })
}

export const getBookmarks = (): Bookmark[] => bookmarks
