import { browserContext } from './browser-context'

const TOOLBAR_HEIGHT = 90
// const DEVTOOLS_HEIGHT = 320
const DEVTOOLS_HEADER_HEIGHT = 36
const RESIZE_HANDLE_SIZE = 5

export function updateBrowserViewBounds(): void {
  const { mainWindow, tabs } = browserContext
  if (!mainWindow || mainWindow.isDestroyed()) return

  const { width, height } = mainWindow.getContentBounds()
  const contentHeight = Math.max(0, height - TOOLBAR_HEIGHT)

  for (const tab of tabs.values()) {
    const hasDevTools = Boolean(tab.devtools)
    const position = tab.devtoolsDockPosition

    const isSideDock = position === 'left' || position === 'right'

    const devWidth =
      hasDevTools && isSideDock ? Math.min(tab.devtoolsSize, Math.floor(width * 0.7)) : 0

    const devHeight =
      hasDevTools && !isSideDock ? Math.min(tab.devtoolsSize, Math.floor(contentHeight * 0.7)) : 0

    let browserBounds: Electron.Rectangle
    let devtoolsBounds: Electron.Rectangle

    const RADIUS = 14
    const dockedBottom = hasDevTools && position === 'bottom'

    if (position === 'left') {
      browserBounds = {
        x: devWidth,
        y: TOOLBAR_HEIGHT,
        width: width - devWidth,
        height: contentHeight
      }

      devtoolsBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT,
        width: devWidth,
        height: contentHeight
      }
    } else if (position === 'right') {
      browserBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT,
        width: width - devWidth,
        height: contentHeight
      }

      devtoolsBounds = {
        x: width - devWidth,
        y: TOOLBAR_HEIGHT,
        width: devWidth,
        height: contentHeight
      }
    } else if (position === 'top') {
      browserBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT + devHeight,
        width,
        height: contentHeight - devHeight
      }

      devtoolsBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT,
        width,
        height: devHeight
      }
    } else {
      browserBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT,
        width,
        height: contentHeight - devHeight
      }

      devtoolsBounds = {
        x: 0,
        y: TOOLBAR_HEIGHT + contentHeight - devHeight,
        width,
        height: devHeight
      }
    }

    tab.view.setBorderRadius(RADIUS)
    tab.view.setBounds({
      ...browserBounds,
      // push the bottom corners off-screen so only the top ones show
      height: browserBounds.height + (dockedBottom ? 0 : RADIUS)
    })

    if (tab.devtools && tab.devtoolsHeader) {
      tab.devtoolsHeader.setBounds({
        ...devtoolsBounds,
        height: DEVTOOLS_HEADER_HEIGHT
      })

      tab.devtools.setBounds({
        ...devtoolsBounds,
        y: devtoolsBounds.y + DEVTOOLS_HEADER_HEIGHT,
        height: devtoolsBounds.height - DEVTOOLS_HEADER_HEIGHT
      })
      if (tab.resizeHandle && hasDevTools) {
        let resizeBounds: Electron.Rectangle

        if (position === 'left') {
          resizeBounds = {
            x: devWidth,
            y: TOOLBAR_HEIGHT,
            width: RESIZE_HANDLE_SIZE,
            height: contentHeight
          }
        } else if (position === 'right') {
          resizeBounds = {
            x: width - devWidth - RESIZE_HANDLE_SIZE,
            y: TOOLBAR_HEIGHT,
            width: RESIZE_HANDLE_SIZE,
            height: contentHeight
          }
        } else if (position === 'top') {
          resizeBounds = {
            x: 0,
            y: TOOLBAR_HEIGHT + devHeight,
            width,
            height: RESIZE_HANDLE_SIZE
          }
        } else {
          resizeBounds = {
            x: 0,
            y: TOOLBAR_HEIGHT + contentHeight - devHeight - RESIZE_HANDLE_SIZE,
            width,
            height: RESIZE_HANDLE_SIZE
          }
        }

        tab.resizeHandle.setBounds(resizeBounds)

        void tab.resizeHandle.webContents
          .executeJavaScript(
            `
    document.getElementById('handle').className =
      '${isSideDock ? '' : 'horizontal'}'
  `
          )
          .catch(() => {})
      }
    }
  }
}
