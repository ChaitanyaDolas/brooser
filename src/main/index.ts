import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createWindow } from './browser/browser-window'
import { getActiveContents, sendBrowserState } from './browser/browser-state'
import { createTab } from './tabs/tab-manager'
import { registerIpcHandlers } from './ipc-handlers'
import { initLibrary } from './library'
import { loadSavedExtensions } from './extensions'

app.whenReady().then(async () => {
  // Set application ID
  electronApp.setAppUserModelId('com.electron')

  // Watch keyboard shortcuts
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize downloads and library
  initLibrary({
    getActiveWebContents: () => getActiveContents() ?? undefined,
    openInNewTab: (url) => createTab(url),
    onDownloadChange: sendBrowserState
  })

  // Load saved extensions before creating the first tab
  await loadSavedExtensions()

  // Register IPC handlers
  registerIpcHandlers()

  // Create the browser window
  createWindow()

  // Recreate the window when the app is activated on macOS
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
