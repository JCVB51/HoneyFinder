import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { buildProductQrUrl } from '../lib/publicAppUrl'

type ProductQrCardProps = {
  title: string
  publicCode: string
  slug?: string
  sellerId?: number
  /** Extra line under the title — e.g. status or ZIP. */
  subtitle?: string
  variant?: 'workspace' | 'public'
  showDestinationLink?: boolean
}

function downloadSvg(svg: SVGSVGElement, filename: string) {
  const clone = svg.cloneNode(true) as SVGSVGElement
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }
  const payload = new XMLSerializer().serializeToString(clone)
  const blob = new Blob([payload], { type: 'image/svg+xml;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(href)
}

export default function ProductQrCard({
  title,
  publicCode,
  slug,
  sellerId,
  subtitle,
  variant = 'workspace',
  showDestinationLink = true,
}: ProductQrCardProps) {
  const labelId = useId()
  const svgWrapRef = useRef<HTMLDivElement | null>(null)
  const [copyStatus, setCopyStatus] = useState<string | null>(null)
  const { url, isLocalOnly } = buildProductQrUrl(publicCode)
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  const productPath =
    sellerId != null && slug ? `/products/${sellerId}/${slug}` : null

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('Link copied')
    } catch {
      setCopyStatus('Could not copy — select the URL manually')
    }
  }

  function downloadQr() {
    const svg = svgWrapRef.current?.querySelector('svg')
    if (!svg) {
      setCopyStatus('QR graphic not ready')
      return
    }
    downloadSvg(svg, `${safeName || 'product'}-qr.svg`)
    setCopyStatus('QR SVG downloaded')
  }

  return (
    <article
      className={`product-qr-card product-qr-card-${variant}`}
      data-qr-url={url}
      data-local-only={isLocalOnly ? 'true' : 'false'}
    >
      <div className="product-qr-card-copy">
        <p className="product-qr-kicker">
          {variant === 'public' ? 'Scannable product QR' : 'Published product QR'}
        </p>
        <h3 id={labelId}>{title}</h3>
        {subtitle ? <p className="product-qr-subtitle">{subtitle}</p> : null}
        <p className="text-dim">
          Encodes the full public URL (not the code alone). Destination stays public and omits
          private contact details.
        </p>
        <p className="product-qr-url">
          <a href={url} target="_blank" rel="noreferrer">
            {url}
          </a>
        </p>
        {isLocalOnly ? (
          <p className="product-qr-local-banner" role="status">
            Local-only development QR — set <code>VITE_PUBLIC_APP_URL</code> to your public HTTPS
            domain before printing labels. Do not use localhost / 127.0.0.1 on production packaging.
          </p>
        ) : null}
        <div className="home-cta-row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void copyLink()}>
            Copy link
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={downloadQr}>
            Download QR
          </button>
          {productPath ? (
            <Link to={productPath} className="btn btn-ghost btn-sm">
              Product page
            </Link>
          ) : null}
          {showDestinationLink ? (
            <Link to={`/qr/${publicCode}`} className="btn btn-ghost btn-sm">
              Open QR destination
            </Link>
          ) : null}
        </div>
        {copyStatus ? (
          <p className="text-dim" role="status">
            {copyStatus}
          </p>
        ) : null}
      </div>

      <div className="product-qr-graphic" ref={svgWrapRef}>
        <QRCodeSVG
          value={url}
          size={variant === 'public' ? 180 : 168}
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#000000"
          level="M"
          title={`QR code for ${title}`}
          role="img"
          aria-labelledby={labelId}
        />
      </div>
    </article>
  )
}
