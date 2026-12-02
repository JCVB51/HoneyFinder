/** Canonical public web origin for QR labels and shareable product links. */

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost')
  )
}

function normalizeOrigin(raw: string): URL {
  const trimmed = raw.trim().replace(/\/+$/, '')
  return new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`)
}

function readVitePublicAppUrl(): string | undefined {
  try {
    const value = import.meta.env?.VITE_PUBLIC_APP_URL
    return typeof value === 'string' ? value : undefined
  } catch {
    return undefined
  }
}

export type PublicAppUrlInfo = {
  /** Absolute origin with no trailing slash, e.g. https://app.example.com */
  origin: string
  /**
   * True when VITE_PUBLIC_APP_URL is unset, or points at localhost / 127.0.0.1.
   * Production QR labels must not use a local-only origin.
   */
  isLocalOnly: boolean
}

/**
 * Resolve the public app origin for QR encoding.
 * Prefers VITE_PUBLIC_APP_URL. Falls back to the current browser origin for local preview only.
 */
export function getPublicAppUrlInfo(
  envValue: string | undefined = readVitePublicAppUrl(),
  browserOrigin: string | undefined = typeof window !== 'undefined' ? window.location.origin : undefined,
): PublicAppUrlInfo {
  const configured = typeof envValue === 'string' ? envValue.trim() : ''
  if (configured) {
    const url = normalizeOrigin(configured)
    return {
      origin: url.origin,
      isLocalOnly: isLocalHostname(url.hostname),
    }
  }

  if (browserOrigin) {
    const url = new URL(browserOrigin)
    return {
      origin: url.origin,
      // No public domain configured → always treat as local/dev QR.
      isLocalOnly: true,
    }
  }

  return { origin: '', isLocalOnly: true }
}

/** Full public QR destination: https://<domain>/qr/<publicCode> (never UUID-only). */
export function buildProductQrUrl(
  publicCode: string,
  envValue?: string,
  browserOrigin?: string,
): { url: string; isLocalOnly: boolean; origin: string } {
  const code = publicCode.trim()
  if (!code) {
    throw new Error('publicCode is required to build a product QR URL')
  }
  const { origin, isLocalOnly } = getPublicAppUrlInfo(envValue, browserOrigin)
  if (!origin) {
    return { url: `/qr/${encodeURIComponent(code)}`, isLocalOnly: true, origin: '' }
  }
  return {
    url: `${origin}/qr/${encodeURIComponent(code)}`,
    isLocalOnly,
    origin,
  }
}
