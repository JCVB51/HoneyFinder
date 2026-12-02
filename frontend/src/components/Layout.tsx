import { Outlet, useLocation } from 'react-router-dom'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import WipBanner from './WipBanner'

const AUTH_PATHS = ['/sign-in', '/create-account', '/forgot-password']

export default function Layout() {
  const { pathname } = useLocation()
  const isAuth = AUTH_PATHS.some((p) => pathname === p)

  if (isAuth) {
    return (
      <div className="app app-auth">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <div className="app-main app-main-auth" id="main-content" tabIndex={-1}>
          <Outlet />
        </div>
      </div>
    )
  }

  return (
    <div className="app bg-site grain">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <WipBanner />
      <div className="app-main" id="main-content" tabIndex={-1}>
        <Outlet />
      </div>
      <SiteFooter />
    </div>
  )
}
