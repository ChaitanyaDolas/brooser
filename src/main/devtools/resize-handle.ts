import { WebContentsView } from 'electron'
import { endDevToolsResize, startDevToolsResize } from './devtools-resize'
import { updateDevToolsResize } from './devtools-manager'

export function createDevToolsResizeHandle(id: number): WebContentsView {
  const handle = new WebContentsView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          * {
            box-sizing: border-box;
          }

          html, body {
            margin: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: #202124;
          }

          #handle {
            width: 100%;
            height: 100%;
            background: transparent;
            cursor: col-resize;
          }

          #handle.horizontal {
            cursor: row-resize;
          }

          #handle:hover,
          #handle.dragging {
            background: #4285f4;
          }
        </style>
      </head>
      <body>
        <div id="handle"></div>

        <script>
          const handle = document.getElementById('handle')

          let dragging = false

          handle.addEventListener('mousedown', (event) => {
            event.preventDefault()

            dragging = true
            handle.classList.add('dragging')

            document.body.style.cursor = getComputedStyle(handle).cursor

            location.href = 'brooser-resize://start'
          })

          document.addEventListener('mousemove', (event) => {
            if (!dragging) return

            const point = window.screenX + event.screenX

            const coordinate = handle.classList.contains('horizontal')
              ? event.screenY
              : event.screenX

            location.href = 'brooser-resize://move?point=' + coordinate
          })

          document.addEventListener('mouseup', () => {
            if (!dragging) return

            dragging = false
            handle.classList.remove('dragging')
            document.body.style.cursor = ''

            location.href = 'brooser-resize://end'
          })
        </script>
      </body>
    </html>
  `

  handle.webContents.on('will-navigate', (event, url) => {
    if (url === 'brooser-resize://start') {
      event.preventDefault()
      startDevToolsResize(id)
      return
    }

    if (url.startsWith('brooser-resize://move')) {
      event.preventDefault()

      const parsedUrl = new URL(url)
      const point = Number(parsedUrl.searchParams.get('point'))

      if (Number.isFinite(point)) {
        updateDevToolsResize(point)
      }

      return
    }

    if (url === 'brooser-resize://end') {
      event.preventDefault()
      endDevToolsResize()
    }
  })

  void handle.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

  return handle
}
