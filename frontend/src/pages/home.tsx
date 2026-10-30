import { Link } from 'react-router-dom'

function Home() {
  return (
    <main>
      <section className="hero">
        <h1>Find Local Honey Near You</h1>
        <p>
          Discover local beekeepers, explore honey products,
          and connect with honey sellers.
        </p>
      </section>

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
            honey products, learn about their sources, and connect
            directly with the people who produce and sell them.
          </p>

          <Link to="/about" className="learn-more">
            Learn More About HoneyFinder
          </Link>
        </div>
      </section>
    </main>
  )
}

export default Home
