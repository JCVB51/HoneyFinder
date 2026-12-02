import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchQr } from '../api/client'
import OriginFacts from '../components/OriginFacts'
import ProductQrCard from '../components/ProductQrCard'
import { friendlyApiError } from '../lib/displayText'

export default function QrInfoPage() {
  const { codeId } = useParams()
  const valid = Boolean(codeId)
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchQr>> | null>(null)
  const [error, setError] = useState<string | null>(
    valid ? null : 'This QR link is missing a product code.',
  )
  const [loading, setLoading] = useState(valid)

  useEffect(() => {
    if (!codeId) return
    const controller = new AbortController()
    ;(async () => {
      try {
        const result = await fetchQr(codeId)
        if (controller.signal.aborted) return
        setData(result)
        setError(null)
      } catch (err) {
        if (controller.signal.aborted) return
        const raw = err instanceof Error ? err.message : 'QR target not found'
        setError(friendlyApiError(raw))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => controller.abort()
  }, [codeId])

  return (
    <main className="page-shell">
      <div className="container detail-narrow">
        <nav className="detail-trail" aria-label="Breadcrumb">
          <Link to="/discover">Discover</Link>
          {data ? (
            <>
              <span aria-hidden="true">/</span>
              <Link to={`/sellers/${data.seller.id}`}>{data.seller.name}</Link>
              <span aria-hidden="true">/</span>
              <Link to={`/products/${data.seller.id}/${data.product.slug}`}>{data.product.title}</Link>
              <span aria-hidden="true">/</span>
              <span>QR</span>
            </>
          ) : null}
        </nav>

        <header className="page-intro page-section-enter">
          <p className="eyebrow">QR product info</p>
          <h1>{data?.product.title ?? 'Scan destination'}</h1>
          <p className="lede">
            Public product destination for code <code>{codeId}</code>. No sign-in required. Private
            seller contact email is never shown here.
          </p>
        </header>

        {loading ? (
          <div className="status-block" role="status">
            Resolving product…
          </div>
        ) : null}
        {error ? (
          <div className="status-block error" role="alert">
            <h2>Unavailable</h2>
            <p>{error}</p>
            <Link to="/discover" className="btn btn-primary btn-sm">
              Find sellers
            </Link>
          </div>
        ) : null}

        {data ? (
          <div className="page-section-enter stack-md">
            {data.product.publicCode ? (
              <ProductQrCard
                variant="public"
                title={data.product.title}
                publicCode={data.product.publicCode}
                slug={data.product.slug}
                sellerId={data.seller.id}
                subtitle={`Seller · ${data.seller.name} · ZIP ${data.seller.zip}`}
                showDestinationLink={false}
              />
            ) : (
              <div className="status-block error" role="alert">
                <h2>QR unavailable</h2>
                <p>
                  The QR API response for this product did not include a <code>publicCode</code>.
                </p>
              </div>
            )}

            <OriginFacts
              disclaimer={data.originDisclaimer}
              floralSource={data.product.floralSource}
              harvestNotes={data.product.harvestNotes}
              originNotes={data.product.originNotes}
              batchCode={data.product.batchCode}
            />

            <div className="panel panel-accent stack-md">
              <p className="section-copy">
                Seller: {data.seller.name} (ZIP {data.seller.zip})
              </p>
              <div className="home-cta-row">
                <Link to={`/sellers/${data.seller.id}`} className="btn btn-primary btn-sm">
                  Open seller
                </Link>
                <Link
                  to={`/products/${data.seller.id}/${data.product.slug}`}
                  className="btn btn-ghost btn-sm"
                >
                  Product page
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  )
}
