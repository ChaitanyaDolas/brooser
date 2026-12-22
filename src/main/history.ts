import { app, type WebContents } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { pathToFileURL } from 'url'

export interface Visit {
  url: string
  title: string
  time: number
  count: number
}

const dataPath = (): string => join(app.getPath('userData'), 'history.json')
const pagePath = (): string => join(app.getPath('userData'), 'history.html')
export const isHistoryPage = (url: string): boolean => url === pathToFileURL(pagePath()).toString()

let visits: Visit[] | undefined

export function getVisits(): Visit[] {
  if (!visits) {
    try {
      visits = JSON.parse(readFileSync(dataPath(), 'utf8')) as Visit[]
    } catch {
      visits = []
    }
  }
  return visits
}

function save(): void {
  try {
    writeFileSync(dataPath(), JSON.stringify(getVisits()))
  } catch (error) {
    console.error('Could not save history:', error)
  }
}

function record(url: string, title: string): void {
  if (!/^https?:/.test(url)) return
  const old = getVisits().find((v) => v.url === url)
  visits = [
    { url, title: title || url, time: Date.now(), count: (old?.count ?? 0) + 1 },
    ...getVisits().filter((v) => v.url !== url)
  ].slice(0, 2000)
  save()
}

const HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>History</title><style>
body{margin:0;padding:40px 16px;background:#000;color:#f2f2f2;font:14px system-ui}
main{max-width:720px;margin:auto}
input{width:100%;box-sizing:border-box;padding:12px 16px;margin-bottom:16px;background:#0d0d0d;color:#fff;border:1px solid #222;border-radius:12px}
button{background:none;border:0;color:#888;cursor:pointer}button:hover{color:#fff}
.row{display:flex;gap:12px;align-items:center;padding:10px 14px;border-radius:10px}.row:hover{background:#111}
a{flex:1;min-width:0;color:inherit;text-decoration:none;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
small{color:#777}
</style></head><body><main><h1>History</h1><input id="q" placeholder="Search history">
<button id="clear">Clear all history</button><div id="list"></div></main><script>
let rows=[]
const act=(q)=>location.href='brooser-history://x?'+q
function draw(){
  const list=document.getElementById('list'), term=document.getElementById('q').value.toLowerCase()
  const found=rows.filter(v=>(v.title+' '+v.url).toLowerCase().includes(term)).slice(0,300)
  list.textContent=found.length?'':'Nothing here yet'
  for(const v of found){
    const row=document.createElement('div'), a=document.createElement('a'), t=document.createElement('small'), x=document.createElement('button')
    row.className='row'; a.href=v.url; a.title=v.url; a.textContent=v.title
    t.textContent=new Date(v.time).toLocaleString()
    x.textContent='✕'; x.title='Remove'; x.onclick=()=>act('remove='+encodeURIComponent(v.url))
    row.append(a,t,x); list.append(row)
  }
}
document.getElementById('q').oninput=draw
document.getElementById('clear').onclick=()=>{if(confirm('Clear all history?'))act('clear=1')}
function render(data){rows=data;draw()}
</script></body></html>`

export function historyPageUrl(): string {
  writeFileSync(pagePath(), HTML)
  return pathToFileURL(pagePath()).toString()
}

/** Call once for every tab. */
export function trackHistory(contents: WebContents): void {
  const refresh = (): void => {
    if (!isHistoryPage(contents.getURL())) return
    contents.executeJavaScript(`render(${JSON.stringify(getVisits())})`).catch(() => {})
  }

  contents.on('did-finish-load', refresh)
  contents.on('did-navigate', (_e, url) => record(url, contents.getTitle()))
  contents.on('did-navigate-in-page', (_e, url, isMainFrame) => {
    if (isMainFrame) record(url, contents.getTitle())
  })
  contents.on('page-title-updated', (_e, title) => {
    const visit = getVisits().find((v) => v.url === contents.getURL())
    if (!visit) return
    visit.title = title
    save()
  })

  contents.on('will-navigate', (event, url) => {
    // Only our own page may change history
    if (!url.startsWith('brooser-history://') || !isHistoryPage(contents.getURL())) return
    event.preventDefault()
    const params = new URL(url).searchParams
    visits = params.has('clear') ? [] : getVisits().filter((v) => v.url !== params.get('remove'))
    save()
    refresh()
  })
}
