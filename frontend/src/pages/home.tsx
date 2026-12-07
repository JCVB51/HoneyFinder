
import { Link } from 'react-router-dom'

function Home() {
  return (
    <main className="home-page">

      {/* Hero Section */}
      <section className="hero">
        <h1>Find Local Honey Near You</h1>

        <p>
          Discover local beekeepers, explore honey products,
          and connect with honey sellers.
        </p>

        <div className="hero-actions">
          <Link to="/how-it-works" className="hero-button primary">
            How It Works
          </Link>

          <Link to="/getting-started" className="hero-button secondary">
            Getting Started
          </Link>
        </div>
      </section>

      {/* What is HoneyFinder? */}
      <section className="about-preview">
        <div className="section-container">
          <h2>What is HoneyFinder?</h2>

          <p>
            HoneyFinder is a platform designed to connect consumers
            with local beekeepers, honey producers, and independent
            sellers.
          </p>

          <p>
            Our goal is to make it easier for people to discover
            honey products and connect
            directly with the people who produce and sell them.
          </p>

          <Link to="/about" className="learn-more">
            Learn More About HoneyFinder
          </Link>
        </div>
      </section>

      {/* Who Is HoneyFinder For? */}
      <section className="audience-section">
        <div className="section-container">
          <h2>Who Is HoneyFinder For?</h2>

          <div className="audience-grid">

            {/* Honey Buyers */}
            <div className="audience-card">
              <h3>Honey Buyers</h3>

              <p>
                Find local honey, sellers, and learn more
                about where products come from.
              </p>
            </div>

            {/* Local Sellers */}
            <div className="audience-card">
              <h3>Local Sellers</h3>

              <p>
                Introduce your honey business, showcase products,
                and connect with potential customers.
              </p>
            </div>

          </div>
        </div>
      </section>

    </main>
  )
}

export default Home
