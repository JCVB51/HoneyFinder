/** Frontend-only display helpers for honest demo copy. No API/schema changes. */

const DRAFT_BOILERPLATE = [
  /seller profile draft/i,
  /complete onboarding before submitting/i,
  /complete onboarding/i,
]

const ORIGIN_PLACEHOLDERS = [
  /^seller-provided origin placeholder$/i,
  /^placeholder$/i,
  /^tbd$/i,
  /^n\/?a$/i,
]

/** Hide onboarding boilerplate that can make an approved public seller look like a draft. */
export function publicSellerDescription(raw: string | null | undefined): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text) return null
  if (DRAFT_BOILERPLATE.some((re) => re.test(text))) return null
  return text
}

/** Treat empty / placeholder origin strings as missing (not verified facts). */
export function sellerProvidedField(raw: string | null | undefined): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text) return null
  if (ORIGIN_PLACEHOLDERS.some((re) => re.test(text))) return null
  return text
}

export function friendlyApiError(message: string): string {
  const m = message.trim()
  if (/invalid product path/i.test(m)) {
    return 'That product link looks incomplete. Open a product from a seller profile or Discover results.'
  }
  if (/authentication required/i.test(m)) {
    return 'Sign in to continue.'
  }
  if (/cannot reach the honeyfinder api/i.test(m)) {
    return 'The HoneyFinder API is not reachable right now. Confirm the local server is running, then retry.'
  }
  return m
}

export function formatSellerStatus(status: string | null | undefined): string {
  switch (status) {
    case 'approved':
      return 'Approved'
    case 'pending_review':
      return 'Pending review'
    case 'rejected':
      return 'Rejected'
    case 'suspended':
      return 'Suspended'
    case 'draft':
      return 'Draft (not public yet)'
    default:
      return status || 'Unknown'
  }
}

export type StatusTone = 'neutral' | 'gold' | 'amber' | 'orange' | 'magenta'

export function sellerStatusTone(status: string | null | undefined): StatusTone {
  switch (status) {
    case 'approved':
      return 'gold'
    case 'pending_review':
      return 'amber'
    case 'rejected':
    case 'suspended':
      return 'orange'
    case 'draft':
      return 'neutral'
    default:
      return 'magenta'
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
