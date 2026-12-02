import { Link } from 'react-router-dom'
import type { NearbySeller, Seller } from '../api/client'

type SellerCardProps = {
  seller: Seller | NearbySeller
  selected?: boolean
  onSelect?: (id: number) => void
}

function hasMiles(s: Seller | NearbySeller): s is NearbySeller {
  return 'miles' in s && typeof s.miles === 'number'
}

export default function SellerCard({ seller, selected = false, onSelect }: SellerCardProps) {
  return (
    <article
      id={`seller-card-${seller.id}`}
      className={`seller-card${selected ? ' is-active' : ''}`}
      role="option"
      aria-selected={selected}
      tabIndex={0}
      onClick={() => onSelect?.(seller.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect?.(seller.id)
        }
      }}
    >
      <div className="seller-card-main">
        <div className="seller-card-top">
          <h3>{seller.name}</h3>
          {hasMiles(seller) ? (
            <span className="seller-miles">{seller.miles.toFixed(1)} mi</span>
          ) : (
            <span className="seller-miles seller-miles-muted">Active</span>
          )}
        </div>
        <dl className="seller-card-meta">
          <div>
            <dt>ZIP</dt>
            <dd>{seller.zip}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>Approximate pin</dd>
          </div>
        </dl>
      </div>
      <div className="seller-card-actions">
        <Link
          to={`/sellers/${seller.id}`}
          className="btn btn-secondary btn-sm seller-card-profile"
          onClick={(event) => event.stopPropagation()}
        >
          Profile &amp; products
        </Link>
      </div>
    </article>
  )
}
