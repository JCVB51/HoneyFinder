import './App.css'

function App() {
  return (
    <div className="app">
      <header className="site-header">
        <div className="header-container">
          <a href="/" className="site-logo">
            HoneyFinder
          </a>

          <nav className="site-nav" aria-label="Main navigation">
            <a href="/">Home</a>
            <a href="/about">About</a>
            <a href="/how-it-works">How It Works</a>
            <a href="/for-sellers">For Sellers</a>
          </nav>

          <button
            className="sign-in-button"
            type="button"
            disabled
            title="Sign in is not available in this prototype"
          >
            Sign In
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <h1>Find Local Honey Near You</h1>
          <p>
            Discover local beekeepers, explore honey products,
            and connect with honey sellers.
          </p>
        </section>
      </main>
    </div>
  )
}

export default App