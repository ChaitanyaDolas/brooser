import { isDownloadsPage } from '../download-page'
import { isLandingUrl } from '../landing'

export const displayUrl = (url: string): string => {
  if (isLandingUrl(url)) return ''
  return isDownloadsPage(url) ? 'brooser://downloads' : url
}

export function normalizeUrl(input: string): string | null {
  const value = input.trim()

  if (!value) return null

  // Treat inputs containing spaces as search queries.
  if (/\s/.test(value)) {
    return `https://www.google.com/search?q=${encodeURIComponent(value)}`
  }

  const url = value.includes('://') ? value : `https://${value}`

  try {
    const parsedUrl = new URL(url)

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return null
    }

    return parsedUrl.toString()
  } catch {
    return null
  }
}
