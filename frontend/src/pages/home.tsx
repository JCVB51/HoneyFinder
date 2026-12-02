import { Link } from 'react-router-dom'
import SearchForm from '../components/SearchForm'

function HeroHoneyTrace() {
  return (
    <svg
      className="home-honey-trace"
      viewBox="0 0 280 160"
      width="280"
      height="160"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path className="home-honey-path home-honey-path-a" d="M48 40 L88 18 L128 40 L128 84 L88 106 L48 84 Z" />
        <path className="home-honey-path home-honey-path-b" d="M128 40 L168 18 L208 40 L208 84 L168 106 L128 84 Z" />
        <path className="home-honey-path home-honey-path-c" d="M88 106 L128 84 L168 106 L168 150 L128 172 L88 150 Z" />
      </g>
    </svg>
  )
}

export default function Home() {
  return (
    <main className="home-page">
      <section className="home-hero-stage">
        <div className="home-hero-backdrop" aria-hidden="true" />
        <div className="container home-hero-layout">
          <div className="home-hero-copy home-hero-reveal">
            <p className="eyebrow">Local honey discovery</p>
            <img
              className="home-brand"
              src="/assets/honeyfinder/honeyfinder-wordmark.png"
              alt="HoneyFinder"
              width={460}
              height={98}
            />
            <h1 className="home-headline">Find honey sellers near your ZIP.</h1>
            <p className="lede home-lede">
              Search public listings by distance, open seller profiles, and connect outside the app.
              Guests can browse freely — sign in only for favorites, reviews, or a seller workspace.
            </p>

            <div className="home-search-stage">
              <div className="home-search-panel">
                <div className="home-search-heading">
                  <h2>Start with a ZIP</h2>
                  <p>Primary action — radius search against the live seller API.</p>
                </div>
                <SearchForm idPrefix="home" submitLabel="Find sellers" />
              </div>
            </div>

            <div className="home-cta-row home-cta-secondary">
              <Link to="/discover" className="btn btn-secondary">
                Browse without signing in
              </Link>
              <Link to="/for-sellers" className="btn btn-ghost">
                Sell on HoneyFinder
              </Link>
            </div>
          </div>

          <aside className="home-hero-visual home-hero-reveal" aria-hidden="true">
            <div className="home-visual-frame">
              <img
                className="home-visual-icon"
                src="/assets/honeyfinder/honeyfinder-icon.png"
                alt=""
                width={220}
                height={220}
              />
              <HeroHoneyTrace />
            </div>
            <p className="home-visual-caption">Central Valley first · expanding outward</p>
          </aside>
        </div>
      </section>

      <section className="home-feature-band">
        <div className="container home-feature-grid">
          <article className="home-feature-card home-feature-card-discover">
            <p className="eyebrow">Discovery</p>
            <h2>How finding sellers works</h2>
            <ol className="home-steps">
              <li>
                <strong>Search a ZIP + radius</strong>
                <span>Approved active sellers return ordered by distance.</span>
              </li>
              <li>
                <strong>Scan list or map</strong>
                <span>Pins use approximate coordinates — not street addresses.</span>
              </li>
              <li>
                <strong>Open a profile</strong>
                <span>View public contact fields and published products when available.</span>
              </li>
            </ol>
            <Link to="/discover" className="btn btn-primary btn-sm">
              Open Discover
            </Link>
          </article>

          <article className="home-feature-card home-feature-card-sell">
            <p className="eyebrow">Sellers</p>
            <h2>List your honey</h2>
            <p className="section-copy">
              Create a seller account, finish your profile, submit for admin review, then publish
              products and QR links after approval. Origin notes stay seller-provided.
            </p>
            <div className="home-cta-row">
              <Link to="/create-account" className="btn btn-orange btn-sm">
                Create seller account
              </Link>
              <Link to="/for-sellers" className="btn btn-ghost btn-sm">
                Seller guide
              </Link>
            </div>
          </article>
        </div>
      </section>
    </main>
  )
}
