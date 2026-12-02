import { Link } from 'react-router-dom'

export default function HowItWorks() {
  return (
    <main className="page-shell">
      <div className="container">
        <header className="page-intro page-section-enter">
          <p className="eyebrow">Guide</p>
          <h1>How HoneyFinder works</h1>
          <p className="lede">
            Search by ZIP, explore public seller cards, and follow up directly. HoneyFinder does not
            process payments or certify honey.
          </p>
        </header>

        <div className="info-stack page-section-enter">
          <section className="info-block">
            <h2>1. Find honey near you</h2>
            <p>
              Enter a 5-digit ZIP and radius. The API returns approved active sellers ordered by
              distance, with approximate coordinates for the map.
            </p>
            <p>
              <Link to="/discover">Open discovery</Link>
            </p>
          </section>

          <section className="info-block">
            <h2>2. Explore sellers and products</h2>
            <p>
              Public profiles show descriptions, contact fields when provided, and published
              products. Origin notes on product and QR pages are seller-provided — not independently
              verified.
            </p>
          </section>

          <section className="info-block">
            <h2>3. Save, review, or sell</h2>
            <p>
              Signed-in consumers can save sellers and leave reviews. Sellers manage profiles,
              products, and QR links in the workspace after admin approval.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
