import { Menu, MenuItemConstructorOptions } from 'electron'
import { browserContext } from '../browser/browser-context'
import { addExtensionFromDialog, listExtensions, removeExtension } from '../extensions'
import { createTab } from '../tabs/tab-manager'
import { getLibraryMenuItems } from '../library'
import { LANDING_URL } from '../landing'
import { openDevTools } from '../devtools/devtools-manager'
import { suggestionSettings } from '../suggestions'
import { historyPageUrl } from '../history'

const HOME_URL = LANDING_URL

export function showAppMenu(): void {
  const { mainWindow } = browserContext
  if (!mainWindow) return

  const extensions = listExtensions()

  const extensionItems: MenuItemConstructorOptions[] = [
    {
      label: 'Add unpacked extension…',
      click: () => void addExtensionFromDialog(mainWindow)
    },
    { type: 'separator' },
    ...(extensions.length > 0
      ? extensions.map((ext): MenuItemConstructorOptions => ({
          label: `${ext.name} (${ext.version})`,
          submenu: [{ label: 'Remove', click: () => void removeExtension(ext.id) }]
        }))
      : [{ label: 'No extensions installed', enabled: false }])
  ]

  Menu.buildFromTemplate([
    { label: 'New Tab', click: () => createTab(HOME_URL) },
    { type: 'separator' },
    ...getLibraryMenuItems(),
    { type: 'separator' },
    { label: 'Developer Tools', click: () => openDevTools() },
    { label: 'Extensions', submenu: extensionItems },
    { label: 'History', click: () => createTab(historyPageUrl()) },
    {
      label: 'Search suggestions',
      type: 'checkbox',
      checked: suggestionSettings.online,
      click: (item) => (suggestionSettings.online = item.checked)
    }
  ]).popup({ window: mainWindow })
}
