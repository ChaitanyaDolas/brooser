import { WebContentsView } from 'electron'
import { closeDevTools, showDevToolsMenu } from './devtools-manager'

export function createDevToolsHeader(id: number): WebContentsView {
  const header = new WebContentsView({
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

          body {
            margin: 0;
            height: 36px;
            background: #202124;
            color: #e8eaed;
            font-family: Arial, sans-serif;
          }

          .toolbar {
            height: 36px;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            padding: 0 12px;
            gap: 8px;
            border-bottom: 1px solid #3c4043;
          }

          button {
            width: 28px;
            height: 28px;
            border: none;
            border-radius: 5px;
            background: transparent;
            color: #bdc1c6;
            font-size: 19px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          button:hover {
            background: #3c4043;
            color: #fff;
          }

          .close:hover {
            background: #ea4335;
            color: white;
          }
        </style>
      </head>

      <body>
        <div class="toolbar">
          <button
            title="DevTools menu"
            onclick="location.href='brooser-devtools://menu'"
          >⋮</button>

          <button
            class="close"
            title="Close Developer Tools"
            onclick="location.href='brooser-devtools://close'"
          >×</button>
        </div>
      </body>
    </html>
  `

  header.webContents.on('will-navigate', (event, url) => {
    if (url === 'brooser-devtools://close') {
      event.preventDefault()
      closeDevTools(id)
    }

    if (url === 'brooser-devtools://menu') {
      event.preventDefault()
      showDevToolsMenu(id)
    }
  })

  void header.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

  return header
}
