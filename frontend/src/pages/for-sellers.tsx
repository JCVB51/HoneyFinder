import { Link } from 'react-router-dom'

export default function ForSellers() {
  return (
    <main className="page-shell">
      <div className="container">
        <header className="page-intro page-section-enter">
          <p className="eyebrow">Sellers</p>
          <h1>Reach neighbors looking for local honey</h1>
          <p className="lede">
            For beekeepers, small producers, and honey businesses. Registration and the seller
            workspace run against the live API.
          </p>
        </header>

        <div className="info-stack page-section-enter">
          <section className="info-block">
            <h2>Get listed</h2>
            <p>
              Create a seller account, finish your profile, and submit for admin review. Only
              approved, active profiles appear in public ZIP search.
            </p>
          </section>

          <section className="info-block">
            <h2>Products and QR</h2>
            <p>
              Draft products with origin notes, then publish after approval. Each product gets a
              stable public code for jar labels. Binary image upload is unavailable in this demo.
            </p>
          </section>

          <section className="info-block">
            <h2>Next step</h2>
            <p className="info-actions">
              <Link to="/create-account" className="btn btn-primary btn-sm">
                Create seller account
              </Link>
              <Link to="/seller" className="btn btn-ghost btn-sm">
                Seller workspace
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}