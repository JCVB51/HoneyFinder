import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import Home from './pages/home'
import HowItWorks from './pages/how-it-works'
import GettingStarted from './pages/getting-started'
import ForSellers from './pages/for-sellers'
import About from './pages/about'
import './App.css'

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <header className="site-header">
          <div className="header-container">
            <NavLink to="/" className="site-logo">
              HoneyFinder
            </NavLink>

            <nav className="site-nav" aria-label="Main navigation">
              <NavLink to="/" end>Home</NavLink>
              <NavLink to="/how-it-works">How It Works</NavLink>
              <NavLink to="/getting-started">Getting Started</NavLink>
              <NavLink to="/for-sellers">For Sellers</NavLink>
              <NavLink to="/about">About</NavLink>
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

        <div className="wip-banner" role="status">
            <strong>Work in Progress (WIP):</strong> HoneyFinder is currently
            under development. Information, features, and page layouts are
            subject to change. Some features described on this website are
            not yet available.
        </div>

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/getting-started" element={<GettingStarted />} />
          <Route path="/for-sellers" element={<ForSellers />} />
          <Route path="/about" element={<About />} />
        </Routes>

        
        <footer className="site-footer">
          <div className="footer-container">
            <span className="footer-brand">HoneyFinder</span>
            <span className="footer-status">
              Website Prototype — Work in Progress
            </span>
          </div>
        </footer>
      </div>
    </BrowserRouter>
  )
}

export default App