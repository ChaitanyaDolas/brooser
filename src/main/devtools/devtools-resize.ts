import { screen } from 'electron'
import { browserContext, type DevToolsDockPosition } from '../browser/browser-context'

interface DevToolsResizeState {
  id: number
  startSize: number
  startPoint: number
  position: DevToolsDockPosition
}

let resizeState: DevToolsResizeState | null = null

export function startDevToolsResize(id: number): void {
  const tab = browserContext.tabs.get(id)

  if (!tab || !tab.devtools || !browserContext.mainWindow) return

  const position = tab.devtoolsDockPosition
  const isSideDock = position === 'left' || position === 'right'

  const cursor = screen.getCursorScreenPoint()

  resizeState = {
    id,
    startSize: tab.devtoolsSize,
    startPoint: isSideDock ? cursor.x : cursor.y,
    position
  }
}

export function getDevToolsResizeState(): DevToolsResizeState | null {
  return resizeState
}

export function endDevToolsResize(): void {
  resizeState = null
}
