import { app, dialog, session } from 'electron'
import type { BrowserWindow } from 'electron'
import { promises as fs } from 'fs'
import { join } from 'path'

export interface ExtensionInfo {
  id: string
  name: string
  version: string
  path: string
}

const registryFile = (): string => join(app.getPath('userData'), 'extensions.json')

async function readRegistry(): Promise<string[]> {
  try {
    return JSON.parse(await fs.readFile(registryFile(), 'utf8')) as string[]
  } catch {
    return []
  }
}

async function writeRegistry(paths: string[]): Promise<void> {
  await fs.writeFile(registryFile(), JSON.stringify(paths, null, 2))
}

export function listExtensions(): ExtensionInfo[] {
  return session.defaultSession.extensions.getAllExtensions().map((ext) => ({
    id: ext.id,
    name: ext.name,
    version: ext.version,
    path: ext.path
  }))
}

// Call after app is ready and before the first window is created.
export async function loadSavedExtensions(): Promise<void> {
  for (const dir of await readRegistry()) {
    try {
      await session.defaultSession.extensions.loadExtension(dir)
    } catch (error) {
      console.error('Failed to load extension', dir, error)
    }
  }
}

export async function addExtensionFromDialog(
  parent: BrowserWindow | null
): Promise<ExtensionInfo | null> {
  const options = {
    title: 'Select an unpacked extension folder (contains manifest.json)',
    properties: ['openDirectory' as const]
  }
  const result = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options)

  const dir = result.filePaths[0]
  if (result.canceled || !dir) return null

  try {
    const ext = await session.defaultSession.extensions.loadExtension(dir)

    const saved = await readRegistry()
    if (!saved.includes(dir)) await writeRegistry([...saved, dir])

    return { id: ext.id, name: ext.name, version: ext.version, path: ext.path }
  } catch (error) {
    dialog.showErrorBox('Could not load extension', String(error))
    return null
  }
}

export async function removeExtension(id: string): Promise<void> {
  const ext = session.defaultSession.extensions.getExtension(id)
  if (!ext) return

  session.defaultSession.extensions.removeExtension(id)
  await writeRegistry((await readRegistry()).filter((p) => p !== ext.path))
}
