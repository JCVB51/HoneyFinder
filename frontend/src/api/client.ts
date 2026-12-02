/** HoneyFinder API client — cookie session for web via Vite `/api` proxy (credentials include). */

const TIMEOUT_MS = 8000
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api'

export type Seller = {
  id: number
  name: string
  zip: string
  lat: number
  lng: number
  description?: string | null
  publicPhone?: string | null
  websiteUrl?: string | null
}

export type NearbySeller = Seller & { miles: number }

export type NearbyResult = {
  center: { zip: string; lat: number; lng: number }
  radiusMiles: number
  sellers: NearbySeller[]
}

export type User = {
  id: number
  email: string
  displayName: string
  role: 'consumer' | 'seller' | 'admin'
  isActive: boolean
  emailVerified: boolean
  homeZip: string | null
  createdAt: string
}

export type SessionInfo = {
  delivery: 'cookie' | 'bearer'
  expiresAt: string
  /** Present only for native mobile client responses — never used by the web app. */
  token?: string
}

export type Product = {
  id: number
  sellerId: number
  slug: string
  publicCode: string
  title: string
  description: string
  honeyType?: string | null
  status: string
  availabilityNotes?: string | null
  floralSource?: string | null
  harvestNotes?: string | null
  originNotes?: string | null
  batchCode?: string | null
  originDisclaimer?: string
  createdAt?: string
  updatedAt?: string
}

type RequestOptions = {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? (options.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'include',
      signal: options.signal ?? controller.signal,
    })
  } catch {
    throw new Error(
      'Cannot reach the HoneyFinder API. Start the server on port 3002, or check VITE_API_URL.',
    )
  } finally {
    clearTimeout(timer)
  }

  const contentType = res.headers.get('content-type') ?? ''
  const body = contentType.includes('application/json')
    ? ((await res.json().catch(() => null)) as { error?: string } | null)
    : null

  if (!res.ok) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new Error(
        'Cannot reach the HoneyFinder API. Start the server on port 3002, or check VITE_API_URL.',
      )
    }
    throw new Error(body?.error ?? `Request failed (HTTP ${res.status})`)
  }
  return body as T
}

export async function fetchSellers(): Promise<Seller[]> {
  const data = await requestJson<{ sellers: Seller[] }>('/sellers')
  return data.sellers
}

export function fetchSellersNear(zip: string, miles: number): Promise<NearbyResult> {
  const params = new URLSearchParams({ zip, miles: String(miles) })
  return requestJson<NearbyResult>(`/sellers/near?${params}`)
}

export function fetchSeller(id: number) {
  return requestJson<{ seller: Seller; originDisclaimer: string }>(`/sellers/${id}`)
}

export function fetchSellerProducts(id: number) {
  return requestJson<{
    products: Array<{
      id: number
      slug: string
      publicCode: string
      title: string
      honeyType: string | null
      availabilityNotes: string | null
    }>
  }>(`/sellers/${id}/products`)
}

export async function findSellerById(id: number): Promise<Seller | null> {
  try {
    const data = await fetchSeller(id)
    return data.seller
  } catch {
    return null
  }
}

export function registerAccount(input: {
  email: string
  password: string
  displayName: string
  role: 'consumer' | 'seller'
  zip?: string
  businessName?: string
}) {
  return requestJson<{
    user: User
    seller: { id: number; businessName: string; status: string; zip: string; isActive: boolean } | null
    emailDelivery: string
    message: string
    session: SessionInfo
    devEmailVerifyToken?: string
  }>('/auth/register', { method: 'POST', body: input })
}

export function login(email: string, password: string) {
  return requestJson<{ user: User; session: SessionInfo }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
}

export function logout() {
  return requestJson<{ ok: boolean }>('/auth/logout', { method: 'POST', body: {} })
}

export function fetchMe() {
  return requestJson<{
    user: User
    seller: { id: number; businessName: string; status: string; zip: string; isActive: boolean } | null
  }>('/auth/me')
}

export function changePassword(currentPassword: string, newPassword: string) {
  return requestJson<{ ok: boolean }>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })
}

export function deactivateAccount() {
  return requestJson<{ ok: boolean }>('/auth/deactivate', { method: 'POST', body: {} })
}

export function requestEmailVerification() {
  return requestJson<{
    ok: boolean
    message: string
    emailDelivery: string
    devEmailVerifyToken?: string
  }>('/auth/request-email-verification', { method: 'POST', body: {} })
}

export function verifyEmail(token: string) {
  return requestJson<{ ok: boolean }>('/auth/verify-email', {
    method: 'POST',
    body: { token },
  })
}

export function forgotPassword(email: string) {
  return requestJson<{
    ok: boolean
    message: string
    emailDelivery: string
    devPasswordResetToken?: string
  }>('/auth/forgot-password', { method: 'POST', body: { email } })
}

export function resetPassword(token: string, newPassword: string) {
  return requestJson<{ ok: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: { token, newPassword },
  })
}

export function updateProfile(input: { displayName?: string; homeZip?: string | null }) {
  return requestJson<{ user: User }>('/account/profile', { method: 'PATCH', body: input })
}

export function fetchFavorites() {
  return requestJson<{
    sellers: Seller[]
    products: Array<{ id: number; slug: string; title: string; publicCode: string; sellerId: number }>
  }>('/account/favorites')
}

export function saveFavoriteSeller(sellerId: number) {
  return requestJson<{ ok: boolean }>(`/account/favorites/sellers/${sellerId}`, {
    method: 'POST',
    body: {},
  })
}

export function removeFavoriteSeller(sellerId: number) {
  return requestJson<{ ok: boolean }>(`/account/favorites/sellers/${sellerId}`, {
    method: 'DELETE',
  })
}

export function removeFavoriteProduct(productId: number) {
  return requestJson<{ ok: boolean }>(`/account/favorites/products/${productId}`, {
    method: 'DELETE',
  })
}

export function fetchNotifications() {
  return requestJson<{
    notifications: Array<{
      id: number
      kind: string
      title: string
      body: string
      linkPath: string | null
      isRead: boolean
      createdAt: string
    }>
  }>('/account/notifications')
}

export function markNotificationRead(id: number) {
  return requestJson<{ ok: boolean }>(`/account/notifications/${id}/read`, {
    method: 'POST',
    body: {},
  })
}

export function createReport(input: {
  reason: string
  details?: string
  sellerId?: number
  productId?: number
  reviewId?: number
}) {
  return requestJson<{ report: { id: number; status: string } }>('/account/reports', {
    method: 'POST',
    body: input,
  })
}

export function fetchNotificationPreferences() {
  return requestJson<{
    preferences: {
      notifyNearbySellers: boolean
      notifyProductUpdates: boolean
      notifyReviewModeration: boolean
    }
    emailNotifications?: string
  }>('/account/notification-preferences')
}

export function updateNotificationPreferences(prefs: {
  notifyNearbySellers: boolean
  notifyProductUpdates: boolean
  notifyReviewModeration: boolean
}) {
  return requestJson<{ preferences: typeof prefs; emailNotifications?: string }>(
    '/account/notification-preferences',
    { method: 'PUT', body: prefs },
  )
}

export function fetchMyReviews() {
  return requestJson<{
    reviews: Array<{
      id: number
      sellerId: number | null
      productId: number | null
      rating: number
      body: string
      status: string
    }>
  }>('/account/reviews/mine')
}

export function createReview(input: {
  rating: number
  body?: string
  sellerId?: number
  productId?: number
}) {
  return requestJson<{ review: { id: number } }>('/account/reviews', {
    method: 'POST',
    body: input,
  })
}

export function fetchSellerMe() {
  return requestJson<{
    seller: {
      id: number
      businessName: string
      description: string
      contactEmail: string
      zip: string
      lat: number
      lng: number
      isActive: boolean
      status: string
      publicPhone: string | null
      websiteUrl: string | null
    }
  }>('/sellers/me')
}

export function updateSellerMe(input: Record<string, unknown>) {
  return requestJson<{ seller: Record<string, unknown> }>('/sellers/me', {
    method: 'PATCH',
    body: input,
  })
}

export function submitSellerApplication() {
  return requestJson<{ seller: { id: number; status: string } }>('/sellers/me/submit', {
    method: 'POST',
    body: {},
  })
}

export function fetchMyProducts() {
  return requestJson<{ products: Product[] }>('/products/mine/list')
}

export function createMyProduct(input: Record<string, unknown>) {
  return requestJson<{ product: Product }>('/products/mine', { method: 'POST', body: input })
}

export function updateMyProduct(productId: number, input: Record<string, unknown>) {
  return requestJson<{ product: Product }>(`/products/mine/${productId}`, {
    method: 'PATCH',
    body: input,
  })
}

export function fetchProduct(sellerId: number, slug: string) {
  return requestJson<{ product: Product; seller: { id: number; name: string } }>(
    `/products/${sellerId}/${slug}`,
  )
}

export function fetchQr(code: string) {
  return requestJson<{
    product: Product & { publicPath: string }
    seller: { id: number; name: string; zip: string }
    originDisclaimer: string
  }>(`/qr/${code}`)
}

export function fetchAdminApplications(status = 'pending_review') {
  return requestJson<{
    applications: Array<{
      id: number
      businessName: string
      status: string
      zip: string
      isActive: boolean
      ownerEmail: string | null
      ownerName: string | null
    }>
  }>(`/admin/seller-applications?status=${encodeURIComponent(status)}`)
}

export function setAdminSellerStatus(
  sellerId: number,
  status: string,
  activate?: boolean,
) {
  return requestJson<{ seller: { id: number; status: string; isActive: boolean } }>(
    `/admin/sellers/${sellerId}/status`,
    { method: 'POST', body: { status, activate } },
  )
}

export function fetchAdminReports(status = 'open') {
  return requestJson<{
    reports: Array<{
      id: number
      reason: string
      details: string
      status: string
      sellerId: number | null
      productId: number | null
      reviewId: number | null
    }>
  }>(`/admin/reports?status=${encodeURIComponent(status)}`)
}

export function resolveAdminReport(id: number, status: 'resolved' | 'dismissed') {
  return requestJson<{ report: { id: number; status: string } }>(
    `/admin/reports/${id}/resolve`,
    { method: 'POST', body: { status } },
  )
}
