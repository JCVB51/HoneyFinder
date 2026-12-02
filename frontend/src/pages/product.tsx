import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchProduct, type Product } from '../api/client'
import OriginFacts from '../components/OriginFacts'
import ProductQrCard from '../components/ProductQrCard'
import { friendlyApiError } from '../lib/displayText'

export default function ProductPage() {
  const { sellerId: sellerIdParam, slug } = useParams<{ sellerId: string; slug: string }>()
  const sellerId = Number(sellerIdParam)
  const valid = Number.isInteger(sellerId) && sellerId > 0 && Boolean(slug)

  const [product, setProduct] = useState<Product | null>(null)
  const [sellerName, setSellerName] = useState('')
  const [error, setError] = useState<string | null>(
    valid ? null : 'Open a product from a seller profile or Discover results.',
  )
  const [loading, setLoading] = useState(valid)

  useEffect(() => {
    if (!valid || !slug) return
    const controller = new AbortController()
    ;(async () => {
      try {
        const data = await fetchProduct(sellerId, slug)
        if (controller.signal.aborted) return
        setProduct(data.product)
        setSellerName(data.seller.name)
        setError(null)
      } catch (err) {
        if (controller.signal.aborted) return
        const raw = err instanceof Error ? err.message : 'Product not found'
        setError(friendlyApiError(raw))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [sellerId, slug, valid])

  return (
    <main className="page-shell">
      <div className="container detail-narrow">
        <nav className="detail-trail" aria-label="Breadcrumb">
          <Link to="/discover">Discover</Link>
          {product ? (
            <>
              <span aria-hidden="true">/</span>
              <Link to={`/sellers/${product.sellerId}`}>{sellerName || 'Seller'}</Link>
              <span aria-hidden="true">/</span>
              <span>{product.title}</span>
            </>
          ) : null}
        </nav>

        <header className="page-intro page-section-enter">
          <p className="eyebrow">Product information</p>
          {product ? (
            <>
              <h1>{product.title}</h1>
              <p className="lede">
                From{' '}
                <Link to={`/sellers/${product.sellerId}`}>{sellerName || 'seller'}</Link>
                . Public page — no sign-in required.
              </p>
            </>
          ) : (
            <h1>Product</h1>
          )}
        </header>

        {loading ? (
          <div className="status-block" role="status">
            Loading product…
          </div>
        ) : null}
        {error ? (
          <div className="status-block error" role="alert">
            <h2>Unavailable</h2>
            <p>{error}</p>
            <Link to="/discover" className="btn btn-secondary btn-sm">
              Discover sellers
            </Link>
          </div>
        ) : null}
        {product ? (
          <div className="page-section-enter stack-md">
            <OriginFacts
              disclaimer={product.originDisclaimer}
              floralSource={product.floralSource}
              harvestNotes={product.harvestNotes}
              originNotes={product.originNotes}
              batchCode={product.batchCode}
            />
            <div className="panel panel-solid stack-md">
              <div>
                <h2 className="detail-subhead">Description</h2>
                <p className="section-copy">
                  {product.description?.trim() || (
                    <span className="missing-value">No public description was provided.</span>
                  )}
                </p>
              </div>
              <div>
                <h2 className="detail-subhead">Availability</h2>
                <p className="section-copy">
                  {product.availabilityNotes?.trim() || (
                    <span className="missing-value">Ask the seller for current availability.</span>
                  )}
                </p>
              </div>
              {product.honeyType?.trim() ? (
                <p className="text-dim">Type: {product.honeyType}</p>
              ) : null}
              <div className="home-cta-row">
                <Link to={`/sellers/${product.sellerId}`} className="btn btn-secondary btn-sm">
                  Seller profile
                </Link>
                <Link to={`/qr/${product.publicCode}`} className="btn btn-ghost btn-sm">
                  QR destination
                </Link>
              </div>
            </div>

            {product.publicCode ? (
              <ProductQrCard
                variant="public"
                title={product.title}
                publicCode={product.publicCode}
                slug={product.slug}
                sellerId={product.sellerId}
                subtitle={`Public code · ${product.publicCode}`}
                showDestinationLink
              />
            ) : (
              <div className="status-block error" role="alert">
                <h2>QR unavailable</h2>
                <p>
                  This published product response did not include a <code>publicCode</code>, so a
                  scannable QR cannot be rendered without a backend change.
                </p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </main>
  )
}
