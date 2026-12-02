import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/discover', label: 'Discover' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/for-sellers', label: 'For sellers' },
  { to: '/about', label: 'About' },
] as const

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()

  return (
    <header className="site-header">
      <div className="header-container">
        <Link to="/" className="site-logo" onClick={() => setOpen(false)}>
          <img
            src="/assets/honeyfinder/honeyfinder-wordmark.png"
            alt="HoneyFinder"
            width={220}
            height={48}
          />
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close' : 'Menu'}
        </button>

        <nav
          id="main-nav"
          className={`site-nav${open ? ' is-open' : ''}`}
          aria-label="Main"
        >
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={'end' in item ? item.end : false}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              <Link to="/account" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                Account
              </Link>
              {user.role === 'seller' || user.role === 'admin' ? (
                <Link to="/seller" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  Seller
                </Link>
              ) : null}
              {user.role === 'admin' ? (
                <Link to="/admin" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                  Admin
                </Link>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setOpen(false)
                  void logout()
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/sign-in" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                Sign in
              </Link>
              <Link
                to="/create-account"
                className="btn btn-secondary btn-sm"
                onClick={() => setOpen(false)}
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
