import { Link } from 'react-router-dom'

export default function About() {
  return (
    <main className="page-shell">
      <div className="container">
        <header className="page-intro page-section-enter">
          <p className="eyebrow">About</p>
          <h1>About HoneyFinder</h1>
          <p className="lede">
            A capstone platform for discovering local honey sellers — starting with ZIP search for
            the Central Valley.
          </p>
        </header>

        <div className="info-stack page-section-enter">
          <section className="info-block">
            <h2>What it is</h2>
            <p>
              HoneyFinder connects people looking for honey with nearby beekeepers and independent
              producers. Guests can search and browse without signing in.
            </p>
          </section>

          <section className="info-block">
            <h2>Who it is for</h2>
            <p>
              Consumers searching by distance, and sellers who want a public presence — from backyard
              hives to established brands.
            </p>
          </section>

          <section className="info-block">
            <h2>Demo scope</h2>
            <p>
              Search, map, accounts, favorites, seller workspace, products, QR pages, and admin
              review use the live API. Origin notes are seller-provided. Email, payments, and image
              upload are out of scope here.
            </p>
            <p className="info-actions">
              <Link to="/discover" className="btn btn-primary btn-sm">
                Try discovery
              </Link>
              <Link to="/how-it-works" className="btn btn-ghost btn-sm">
                How it works
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
