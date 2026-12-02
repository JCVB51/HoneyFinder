import { Link } from 'react-router-dom'

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-container">
        <div className="footer-brand">
          <img
            src="/assets/honeyfinder/honeyfinder-wordmark.png"
            alt="HoneyFinder"
            width={180}
            height={40}
          />
          <p>Local honey discovery for the Central Valley and beyond.</p>
        </div>

        <div className="footer-col">
          <h2>Explore</h2>
          <Link to="/discover">Discover sellers</Link>
          <Link to="/how-it-works">How it works</Link>
          <Link to="/about">About</Link>
        </div>

        <div className="footer-col">
          <h2>Accounts</h2>
          <Link to="/for-sellers">For sellers</Link>
          <Link to="/sign-in">Sign in</Link>
          <Link to="/create-account">Create account</Link>
        </div>

        <p className="footer-status">
          Capstone demo — no payments. Origin details are seller-provided.
        </p>
      </div>
    </footer>
  )
}
