import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  createReport,
  createReview,
  fetchSeller,
  fetchSellerProducts,
  saveFavoriteSeller,
  type Seller,
} from '../api/client'
import { useAuth } from '../auth/useAuth'
import { friendlyApiError, publicSellerDescription } from '../lib/displayText'

function MissingValue({ label = 'Not provided by seller' }: { label?: string }) {
  return <span className="missing-value">{label}</span>
}

export default function SellerProfile() {
  const { sellerId } = useParams()
  const id = Number(sellerId)
  const valid = Number.isFinite(id) && id > 0
  const { user } = useAuth()
  const [seller, setSeller] = useState<Seller | null>(null)
  const [disclaimer, setDisclaimer] = useState('')
  const [products, setProducts] = useState<
    Awaited<ReturnType<typeof fetchSellerProducts>>['products']
  >([])
  const [loading, setLoading] = useState(valid)
  const [error, setError] = useState<string | null>(valid ? null : 'Invalid seller id')
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    ;(async () => {
      try {
        const [detail, productData] = await Promise.all([
          fetchSeller(id),
          fetchSellerProducts(id),
        ])
        if (controller.signal.aborted) return
        setSeller(detail.seller)
        setDisclaimer(detail.originDisclaimer)
        setProducts(productData.products)
        setError(null)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(friendlyApiError(err instanceof Error ? err.message : 'Failed to load seller'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [id, valid])

  const description = publicSellerDescription(seller?.description)

  return (
    <main className="page-shell">
      <div className="container">
        <nav className="detail-trail" aria-label="Breadcrumb">
          <Link to="/discover">Discover</Link>
          <span aria-hidden="true">/</span>
          <span>{seller?.name ?? 'Seller profile'}</span>
        </nav>
        <p className="eyebrow">Public seller profile</p>

        {loading ? (
          <div className="status-block" role="status">
            Loading seller…
          </div>
        ) : null}
        {error ? (
          <div className="status-block error" role="alert">
            <h2>Unavailable</h2>
            <p>{error}</p>
            <Link to="/discover" className="btn btn-secondary btn-sm" style={{ marginTop: '1rem' }}>
              Back to discovery
            </Link>
          </div>
        ) : null}
        {status ? (
          <p className="text-dim" role="status">
            {status}
          </p>
        ) : null}

        {seller ? (
          <>
            <div className="detail-hero page-section-enter">
              <div className="panel panel-solid">
                <h1>{seller.name}</h1>
                <div className="detail-meta">
                  <span>ZIP {seller.zip}</span>
                  <span>Approximate map location</span>
                </div>
                {description ? (
                  <p className="section-copy" style={{ marginTop: '1rem' }}>
                    {description}
                  </p>
                ) : (
                  <p className="missing-value" style={{ marginTop: '1rem' }}>
                    This seller has not added a public description yet.
                  </p>
                )}
                {disclaimer ? (
                  <p className="text-dim detail-disclaimer">{disclaimer}</p>
                ) : null}
                <div className="home-cta-row">
                  <Link to="/discover" className="btn btn-secondary btn-sm">
                    Back to results
                  </Link>
                  {user ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await saveFavoriteSeller(seller.id)
                              setStatus('Saved to favorites')
                              setError(null)
                            } catch (err) {
                              setError(
                                friendlyApiError(
                                  err instanceof Error ? err.message : 'Could not save',
                                ),
                              )
                            }
                          })()
                        }}
                      >
                        Save seller
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await createReview({
                                sellerId: seller.id,
                                rating: 5,
                                body: 'Visited via HoneyFinder discovery.',
                              })
                              setStatus('Review submitted (moderation may apply)')
                              setError(null)
                            } catch (err) {
                              setError(
                                friendlyApiError(
                                  err instanceof Error ? err.message : 'Review failed',
                                ),
                              )
                            }
                          })()
                        }}
                      >
                        Leave 5★ review
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              const data = await createReport({
                                sellerId: seller.id,
                                reason: 'other',
                                details: 'Reported from public seller profile',
                              })
                              setStatus(`Report submitted (#${data.report.id})`)
                              setError(null)
                            } catch (err) {
                              setError(
                                friendlyApiError(
                                  err instanceof Error ? err.message : 'Report failed',
                                ),
                              )
                            }
                          })()
                        }}
                      >
                        Report listing
                      </button>
                    </>
                  ) : (
                    <Link to="/sign-in" className="btn btn-ghost btn-sm">
                      Sign in to save or review
                    </Link>
                  )}
                </div>
              </div>

              <div className="panel panel-accent contact-panel">
                <h2 className="section-title contact-panel-title">Public contact</h2>
                <ul className="contact-list">
                  <li>
                    <span className="contact-label">Phone</span>
                    {seller.publicPhone ? (
                      <a href={`tel:${seller.publicPhone}`}>{seller.publicPhone}</a>
                    ) : (
                      <MissingValue />
                    )}
                  </li>
                  <li>
                    <span className="contact-label">Website</span>
                    {seller.websiteUrl ? (
                      <a href={seller.websiteUrl} rel="noreferrer" target="_blank">
                        Visit website
                      </a>
                    ) : (
                      <MissingValue />
                    )}
                  </li>
                </ul>
                <p className="text-dim contact-note">
                  Private contact email is never returned by public seller endpoints. Connect
                  outside the app using the fields above when provided.
                </p>
              </div>
            </div>

            <section className="stack-md page-section-enter">
              <div className="section-heading-row">
                <h2 className="section-title">Published products</h2>
                <p className="text-dim section-heading-note">
                  Open a product to see details and the scannable QR.
                </p>
              </div>
              {products.length === 0 ? (
                <div className="empty-state">
                  <h3>No published products yet</h3>
                  <p>This seller has not published a public catalog. Drafts stay private.</p>
                </div>
              ) : (
                <div className="product-grid">
                  {products.map((p) => (
                    <article className="product-card" key={p.id}>
                      <h3>{p.title}</h3>
                      <p>
                        {p.honeyType?.trim() || 'Honey'} ·{' '}
                        {p.availabilityNotes?.trim() || 'Ask seller for availability'}
                      </p>
                      <div className="product-card-actions">
                        <Link
                          to={`/products/${seller.id}/${p.slug}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Product &amp; QR
                        </Link>
                        {p.publicCode ? (
                          <Link to={`/qr/${p.publicCode}`} className="btn btn-ghost btn-sm">
                            QR destination
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  )
}
