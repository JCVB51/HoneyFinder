import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import {
  createMyProduct,
  fetchMyProducts,
  fetchSellerMe,
  submitSellerApplication,
  updateMyProduct,
  updateSellerMe,
  type Product,
} from '../../api/client'
import ProductQrCard from '../../components/ProductQrCard'
import StatusBadge from '../../components/StatusBadge'
import {
  formatSellerStatus,
  friendlyApiError,
  publicSellerDescription,
  sellerStatusTone,
} from '../../lib/displayText'

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'products', label: 'Products' },
  { id: 'qr', label: 'QR links' },
  { id: 'preview', label: 'Public preview' },
] as const

type TabId = (typeof TABS)[number]['id']

function productStatusTone(status: string): 'gold' | 'amber' | 'neutral' {
  if (status === 'published') return 'gold'
  if (status === 'draft') return 'amber'
  return 'neutral'
}

export default function SellerWorkspace() {
  const { user, loading } = useAuth()
  const [tab, setTab] = useState<TabId>('profile')
  const [seller, setSeller] = useState<Awaited<ReturnType<typeof fetchSellerMe>>['seller'] | null>(
    null,
  )
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')

  async function reload() {
    const me = await fetchSellerMe()
    setSeller(me.seller)
    const mine = await fetchMyProducts()
    setProducts(mine.products)
  }

  useEffect(() => {
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) return
    let cancelled = false
    ;(async () => {
      try {
        await reload()
        if (!cancelled) setError(null)
      } catch (err) {
        if (!cancelled) {
          setError(friendlyApiError(err instanceof Error ? err.message : 'Failed to load seller'))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user])

  const draftProducts = products.filter((p) => p.status === 'draft')
  const publishedProducts = products.filter((p) => p.status === 'published')
  const draftCount = draftProducts.length
  const publishedCount = publishedProducts.length
  const isApprovedActive = seller?.status === 'approved' && seller.isActive
  const canSubmit = Boolean(seller && ['draft', 'rejected'].includes(seller.status))
  const publicDescription = publicSellerDescription(seller?.description)

  function switchTab(next: TabId) {
    setTab(next)
    setError(null)
    setStatus(null)
  }

  if (loading) {
    return (
      <main className="workspace">
        <div className="container status-block">Loading workspace…</div>
      </main>
    )
  }

  if (!user) {
    return (
      <main className="workspace">
        <div className="container panel panel-solid empty-gate">
          <h1>Seller workspace</h1>
          <p className="section-copy">Sign in with a seller account to manage your listing.</p>
          <Link to="/sign-in" className="btn btn-primary btn-sm">
            Sign in
          </Link>
        </div>
      </main>
    )
  }

  if (user.role !== 'seller' && user.role !== 'admin') {
    return (
      <main className="workspace">
        <div className="container panel panel-solid empty-gate">
          <h1>Seller workspace</h1>
          <p className="section-copy">This area is for seller accounts.</p>
          <Link to="/create-account" className="btn btn-secondary btn-sm">
            Create seller account
          </Link>
        </div>
      </main>
    )
  }

  const listingNote = isApprovedActive
    ? 'Listed in public discovery'
    : seller?.status === 'approved'
      ? 'Approved but inactive'
      : seller?.status === 'pending_review'
        ? 'Waiting on admin review'
        : 'Not listed publicly yet'

  return (
    <main className="workspace seller-dashboard">
      <div className="container">
        <header className="workspace-header page-section-enter">
          <div>
            <p className="eyebrow">Seller workspace</p>
            <h1>{seller?.businessName ?? 'Your listing'}</h1>
            <div className="workspace-meta">
              <StatusBadge tone={sellerStatusTone(seller?.status)}>
                {formatSellerStatus(seller?.status)}
              </StatusBadge>
              {seller?.isActive ? (
                <StatusBadge tone="gold">Active</StatusBadge>
              ) : (
                <StatusBadge tone="neutral">Inactive</StatusBadge>
              )}
              <span className="text-dim">{listingNote}</span>
            </div>
          </div>
          <div className="home-cta-row">
            {isApprovedActive ? (
              <Link to={`/sellers/${seller!.id}`} className="btn btn-primary btn-sm">
                Public profile
              </Link>
            ) : null}
            <Link to="/discover" className="btn btn-secondary btn-sm">
              Discover
            </Link>
          </div>
        </header>

        {error ? (
          <p className="text-orange dash-flash" role="alert">
            {error}
          </p>
        ) : null}
        {status ? (
          <p className="text-dim dash-flash" role="status">
            {status}
          </p>
        ) : null}

        <div className="dash-summary">
          <div className="dash-summary-tile static">
            <span className="label">Listing</span>
            <span className="value">{formatSellerStatus(seller?.status)}</span>
          </div>
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('products')}>
            <span className="label">Published</span>
            <span className="value">{publishedCount}</span>
          </button>
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('products')}>
            <span className="label">Drafts</span>
            <span className="value">{draftCount}</span>
          </button>
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('qr')}>
            <span className="label">QR codes</span>
            <span className="value">{publishedCount}</span>
          </button>
        </div>

        <div className="seller-primary-actions">
          {canSubmit ? (
            <button
              type="button"
              className="btn btn-orange btn-sm"
              onClick={() => switchTab('onboarding')}
            >
              Finish onboarding
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => switchTab('products')}
          >
            Manage products
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => switchTab('qr')}>
            QR links
          </button>
        </div>

        <nav className="workspace-nav dash-nav" aria-label="Seller workspace">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => switchTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'profile' && seller ? (
          <section className="dash-panel panel panel-solid stack-md" aria-labelledby="seller-profile-heading">
            <div className="dash-panel-head">
              <h2 id="seller-profile-heading">Public profile</h2>
              <p className="text-dim">
                Guests see business name, ZIP, description, and public contact fields only.
              </p>
            </div>
            {!publicDescription && seller.description?.trim() ? (
              <p className="text-dim" role="status">
                Stored description still contains onboarding placeholder text. It is hidden on the
                public profile while your listing is approved — replace it with a real public bio.
              </p>
            ) : null}
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="biz">Business name</label>
                <input
                  id="biz"
                  className="input"
                  value={seller.businessName}
                  onChange={(e) => setSeller({ ...seller, businessName: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="szip">Public ZIP</label>
                <input
                  id="szip"
                  className="input"
                  value={seller.zip}
                  onChange={(e) =>
                    setSeller({ ...seller, zip: e.target.value.replace(/\D/g, '').slice(0, 5) })
                  }
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="desc">Public description</label>
              <textarea
                id="desc"
                className="textarea"
                value={seller.description}
                onChange={(e) => setSeller({ ...seller, description: e.target.value })}
              />
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="phone">Public phone</label>
                <input
                  id="phone"
                  className="input"
                  value={seller.publicPhone ?? ''}
                  onChange={(e) => setSeller({ ...seller, publicPhone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="web">Website</label>
                <input
                  id="web"
                  className="input"
                  value={seller.websiteUrl ?? ''}
                  onChange={(e) => setSeller({ ...seller, websiteUrl: e.target.value })}
                />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                void (async () => {
                  try {
                    const data = await updateSellerMe({
                      businessName: seller.businessName,
                      description: seller.description,
                      zip: seller.zip,
                      publicPhone: seller.publicPhone,
                      websiteUrl: seller.websiteUrl,
                    })
                    setSeller(data.seller as typeof seller)
                    setStatus('Profile saved')
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Save failed')
                  }
                })()
              }}
            >
              Save profile
            </button>
          </section>
        ) : null}

        {tab === 'onboarding' ? (
          <section className="dash-panel panel panel-solid stack-md" aria-labelledby="onboarding-heading">
            <div className="dash-panel-head">
              <h2 id="onboarding-heading">Onboarding</h2>
              <p className="text-dim">
                Status stays consistent with your listing: {formatSellerStatus(seller?.status)}
                {seller?.isActive ? ' · Active' : ' · Inactive'}.
              </p>
            </div>
            <ol className="onboarding-steps">
              <li className="is-done">
                <strong>Account created</strong>
                <span>Seller workspace is available for this login.</span>
              </li>
              <li className={seller && seller.status !== 'draft' ? 'is-done' : undefined}>
                <strong>Profile ready</strong>
                <span>Business name, ZIP, and public description saved.</span>
              </li>
              <li
                className={
                  seller && ['pending_review', 'approved'].includes(seller.status)
                    ? 'is-done'
                    : undefined
                }
              >
                <strong>Submitted for review</strong>
                <span>
                  {seller?.status === 'pending_review'
                    ? 'Application is waiting on admin review.'
                    : seller?.status === 'approved'
                      ? 'Review complete — listing approved.'
                      : 'Submit when the profile is ready.'}
                </span>
              </li>
              <li className={isApprovedActive ? 'is-done' : undefined}>
                <strong>Public discovery</strong>
                <span>
                  {isApprovedActive
                    ? 'Approved and active — visible in ZIP search.'
                    : 'Only approved + active sellers appear publicly.'}
                </span>
              </li>
            </ol>
            {isApprovedActive ? (
              <p className="text-dim" role="status">
                Onboarding is complete for this listing. Manage products and QR links next.
              </p>
            ) : (
              <button
                type="button"
                className="btn btn-orange btn-sm"
                disabled={!canSubmit}
                onClick={() => {
                  void (async () => {
                    try {
                      const data = await submitSellerApplication()
                      setStatus(`Submitted — status ${data.seller.status}`)
                      await reload()
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Submit failed')
                    }
                  })()
                }}
              >
                Submit for review
              </button>
            )}
          </section>
        ) : null}

        {tab === 'products' ? (
          <div className="dash-split">
            <section className="dash-panel panel panel-solid stack-md" aria-labelledby="add-product-heading">
              <div className="dash-panel-head">
                <h2 id="add-product-heading">Add draft product</h2>
                <p className="text-dim">
                  Drafts stay private. Publishing requires an approved seller profile
                  {seller?.status === 'approved' ? '' : ` (current: ${seller?.status ?? '—'})`}.
                </p>
              </div>
              <div className="field">
                <label htmlFor="ptitle">Title</label>
                <input
                  id="ptitle"
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="pslug">Slug</label>
                <input
                  id="pslug"
                  className="input"
                  value={slug}
                  onChange={(e) =>
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, '-')
                        .replace(/^-|-$/g, ''),
                    )
                  }
                  placeholder="wildflower-jar"
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void (async () => {
                    try {
                      await createMyProduct({
                        title,
                        slug,
                        status: 'draft',
                        description: '',
                      })
                      setTitle('')
                      setSlug('')
                      setStatus('Draft product created (private until you publish)')
                      setError(null)
                      await reload()
                    } catch (err) {
                      setError(
                        friendlyApiError(err instanceof Error ? err.message : 'Create failed'),
                      )
                    }
                  })()
                }}
              >
                Create draft product
              </button>
            </section>

            <section className="dash-panel panel panel-accent stack-md" aria-labelledby="catalog-heading">
              <div className="dash-panel-head">
                <h2 id="catalog-heading">Catalog</h2>
                <p className="text-dim">
                  {publishedCount} published · {draftCount} draft
                </p>
              </div>
              {products.length === 0 ? (
                <div className="empty-state">
                  <h3>No products yet</h3>
                  <p>Create a draft, then publish after approval.</p>
                </div>
              ) : (
                <ul className="catalog-list">
                  {products.map((p) => (
                    <li key={p.id}>
                      <div className="catalog-list-main">
                        <strong>{p.title}</strong>
                        <StatusBadge tone={productStatusTone(p.status)}>{p.status}</StatusBadge>
                      </div>
                      <div className="catalog-list-actions">
                        {p.status === 'published' ? (
                          <>
                            <Link
                              to={`/products/${p.sellerId}/${p.slug}`}
                              className="btn btn-ghost btn-sm"
                            >
                              Public page
                            </Link>
                            <Link to={`/qr/${p.publicCode}`} className="btn btn-ghost btn-sm">
                              QR
                            </Link>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => switchTab('qr')}
                            >
                              QR card
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              void (async () => {
                                try {
                                  await updateMyProduct(p.id, { status: 'published' })
                                  setStatus(`Published ${p.title}`)
                                  setError(null)
                                  await reload()
                                } catch (err) {
                                  setError(
                                    friendlyApiError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Publish failed — seller must be approved',
                                    ),
                                  )
                                }
                              })()
                            }}
                          >
                            Publish
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}

        {tab === 'qr' ? (
          <section className="stack-md" aria-labelledby="qr-heading">
            <div className="dash-panel panel panel-solid stack-md">
              <div className="dash-panel-head">
                <h2 id="qr-heading">QR links by product</h2>
                <p className="text-dim">
                  Each card belongs to one published product. Codes reuse the stable{' '}
                  <code>publicCode</code> — drafts never appear here.
                </p>
              </div>
            </div>
            {publishedProducts.length === 0 ? (
              <div className="empty-state">
                <h3>No published product QRs</h3>
                <p>Publish a product from the Products tab after your seller profile is approved.</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => switchTab('products')}
                >
                  Go to products
                </button>
              </div>
            ) : (
              publishedProducts.map((p) =>
                p.publicCode ? (
                  <ProductQrCard
                    key={p.id}
                    title={p.title}
                    publicCode={p.publicCode}
                    slug={p.slug}
                    sellerId={p.sellerId}
                    subtitle={`Published product · slug ${p.slug}`}
                  />
                ) : (
                  <div key={p.id} className="status-block error" role="alert">
                    <h2>{p.title}</h2>
                    <p>
                      This published product is missing <code>publicCode</code> in the API response,
                      so a QR cannot be rendered without a backend change.
                    </p>
                  </div>
                ),
              )
            )}
          </section>
        ) : null}

        {tab === 'preview' ? (
          <section className="dash-panel panel panel-neon stack-md" aria-labelledby="preview-heading">
            <div className="dash-panel-head">
              <h2 id="preview-heading">Public preview</h2>
              <p className="text-dim">
                Guests see approved active sellers only. Contact email is never included in public
                responses. Draft products stay private.
              </p>
            </div>
            {isApprovedActive ? (
              <>
                <p className="section-copy">
                  Public description:{' '}
                  {publicDescription || (
                    <span className="missing-value">Not shown (placeholder or empty)</span>
                  )}
                </p>
                <div className="home-cta-row">
                  <Link to={`/sellers/${seller!.id}`} className="btn btn-secondary btn-sm">
                    Open public profile
                  </Link>
                  {publishedProducts[0] ? (
                    <Link
                      to={`/products/${publishedProducts[0].sellerId}/${publishedProducts[0].slug}`}
                      className="btn btn-ghost btn-sm"
                    >
                      Sample product &amp; QR
                    </Link>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="text-dim">Not public until approved and active.</p>
            )}
          </section>
        ) : null}
      </div>
    </main>
  )
}
