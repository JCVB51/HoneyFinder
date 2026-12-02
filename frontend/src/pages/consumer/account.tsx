import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import StatusBadge from '../../components/StatusBadge'
import {
  changePassword,
  deactivateAccount,
  fetchFavorites,
  fetchMyReviews,
  fetchNotificationPreferences,
  fetchNotifications,
  markNotificationRead,
  removeFavoriteProduct,
  removeFavoriteSeller,
  requestEmailVerification,
  updateNotificationPreferences,
  updateProfile,
  verifyEmail,
} from '../../api/client'

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'saved', label: 'Saved' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'security', label: 'Security' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function ConsumerAccount() {
  const { user, loading, logout, refresh } = useAuth()
  const [tab, setTab] = useState<TabId>('profile')
  const [draftName, setDraftName] = useState<string | null>(null)
  const [draftZip, setDraftZip] = useState<string | null>(null)
  const displayName = draftName ?? user?.displayName ?? ''
  const homeZip = draftZip ?? user?.homeZip ?? ''
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<Awaited<ReturnType<typeof fetchFavorites>> | null>(
    null,
  )
  const [reviews, setReviews] = useState<Awaited<ReturnType<typeof fetchMyReviews>>['reviews']>([])
  const [notifications, setNotifications] = useState<
    Awaited<ReturnType<typeof fetchNotifications>>['notifications']
  >([])
  const [prefs, setPrefs] = useState({
    notifyNearbySellers: true,
    notifyProductUpdates: true,
    notifyReviewModeration: true,
  })
  const [emailNote, setEmailNote] = useState<string | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [verifyToken, setVerifyToken] = useState('')

  const [summaryReady, setSummaryReady] = useState(false)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    ;(async () => {
      try {
        const [favData, reviewData, noteData] = await Promise.all([
          fetchFavorites(),
          fetchMyReviews(),
          fetchNotifications(),
        ])
        if (!cancelled) {
          setFavorites(favData)
          setReviews(reviewData.reviews ?? [])
          setNotifications(noteData.notifications ?? [])
          setSummaryReady(true)
        }
      } catch {
        // Summary counts are best-effort; tab loads still report errors below.
        if (!cancelled) setSummaryReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    ;(async () => {
      try {
        if (tab === 'saved') {
          const data = await fetchFavorites()
          if (!cancelled) setFavorites(data)
        }
        if (tab === 'reviews') {
          const data = await fetchMyReviews()
          if (!cancelled) setReviews(data.reviews)
        }
        if (tab === 'notifications') {
          const [prefData, noteData] = await Promise.all([
            fetchNotificationPreferences(),
            fetchNotifications(),
          ])
          if (!cancelled) {
            setPrefs({
              notifyNearbySellers: prefData.preferences.notifyNearbySellers,
              notifyProductUpdates: prefData.preferences.notifyProductUpdates,
              notifyReviewModeration: prefData.preferences.notifyReviewModeration,
            })
            setEmailNote(prefData.emailNotifications ?? null)
            setNotifications(noteData.notifications)
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, tab])

  function switchTab(next: TabId) {
    setTab(next)
    setError(null)
    setStatus(null)
  }

  if (loading) {
    return (
      <main className="workspace">
        <div className="container status-block">Loading account…</div>
      </main>
    )
  }

  if (!user) {
    return (
      <main className="workspace">
        <div className="container panel panel-solid empty-gate">
          <h1>Your account</h1>
          <p className="section-copy">Sign in to manage profile, favorites, and reviews.</p>
          <Link to="/sign-in" className="btn btn-primary btn-sm">
            Sign in
          </Link>
        </div>
      </main>
    )
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length

  return (
    <main className="workspace account-dashboard">
      <div className="container">
        <header className="workspace-header page-section-enter">
          <div>
            <p className="eyebrow">Consumer account</p>
            <h1>{user.displayName}</h1>
            <div className="workspace-meta">
              <span>{user.email}</span>
              <StatusBadge tone={user.emailVerified ? 'gold' : 'amber'}>
                {user.emailVerified ? 'Email verified' : 'Email not verified'}
              </StatusBadge>
            </div>
          </div>
          <div className="home-cta-row">
            <Link to="/discover" className="btn btn-secondary btn-sm">
              Discover
            </Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void logout()}>
              Sign out
            </button>
          </div>
        </header>

        <div className="dash-summary">
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('saved')}>
            <span className="label">Saved</span>
            <span className="value">
              {favorites
                ? favorites.sellers.length + favorites.products.length
                : '—'}
            </span>
          </button>
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('reviews')}>
            <span className="label">Reviews</span>
            <span className="value">{summaryReady ? String(reviews.length) : '—'}</span>
          </button>
          <button
            type="button"
            className="dash-summary-tile"
            onClick={() => switchTab('notifications')}
          >
            <span className="label">Unread</span>
            <span className="value">{summaryReady ? String(unreadCount) : '—'}</span>
          </button>
          <button type="button" className="dash-summary-tile" onClick={() => switchTab('security')}>
            <span className="label">Security</span>
            <span className="value">{user.emailVerified ? 'OK' : 'Verify'}</span>
          </button>
        </div>

        <nav className="workspace-nav dash-nav" aria-label="Account sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => switchTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {error ? (
          <p className="text-orange dash-flash" role="alert">
            {error}
          </p>
        ) : null}
        {status ? (
          <p className="text-dim dash-flash" role="status">
            {status}
          </p>
        ) : null}

        {tab === 'profile' ? (
          <section className="dash-panel panel panel-solid stack-md" aria-labelledby="profile-heading">
            <div className="dash-panel-head">
              <h2 id="profile-heading">Profile</h2>
              <p className="text-dim">Public-facing display name and home ZIP for nearby alerts.</p>
            </div>
            <div className="form-row form-row-2">
              <div className="field">
                <label htmlFor="display-name">Display name</label>
                <input
                  id="display-name"
                  className="input"
                  value={displayName}
                  onChange={(e) => setDraftName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="home-zip">Home ZIP</label>
                <input
                  id="home-zip"
                  className="input"
                  value={homeZip}
                  onChange={(e) => setDraftZip(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="93301"
                />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                void (async () => {
                  try {
                    await updateProfile({
                      displayName,
                      homeZip: homeZip || null,
                    })
                    await refresh()
                    setStatus('Profile saved')
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Save failed')
                  }
                })()
              }}
            >
              Save profile
            </button>
          </section>
        ) : null}

        {tab === 'saved' ? (
          <section className="dash-panel panel panel-solid stack-md" aria-labelledby="saved-heading">
            <div className="dash-panel-head">
              <h2 id="saved-heading">Saved sellers &amp; products</h2>
              <p className="text-dim">
                Saved products open the public product page with a scannable QR.
              </p>
            </div>
            {(favorites?.sellers.length || favorites?.products.length) ? (
              <div className="saved-grid">
                <div>
                  <h3 className="dash-subhead">Sellers</h3>
                  <ul className="dash-list">
                    {(favorites?.sellers ?? []).map((s) => (
                      <li key={`s-${s.id}`}>
                        <div>
                          <Link to={`/sellers/${s.id}`}>{s.name}</Link>
                          <span className="text-dim">ZIP {s.zip}</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            void (async () => {
                              try {
                                await removeFavoriteSeller(s.id)
                                setFavorites(await fetchFavorites())
                                setStatus('Removed saved seller')
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Remove failed')
                              }
                            })()
                          }}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                    {!favorites?.sellers.length ? (
                      <li className="text-dim">No saved sellers</li>
                    ) : null}
                  </ul>
                </div>
                <div>
                  <h3 className="dash-subhead">Products</h3>
                  <ul className="dash-list">
                    {(favorites?.products ?? []).map((p) => (
                      <li key={`p-${p.id}`}>
                        <div>
                          <Link to={`/products/${p.sellerId}/${p.slug}`}>{p.title}</Link>
                          <span className="saved-product-links">
                            <Link to={`/products/${p.sellerId}/${p.slug}`}>Product &amp; QR</Link>
                            {p.publicCode ? (
                              <>
                                {' · '}
                                <Link to={`/qr/${p.publicCode}`}>QR destination</Link>
                              </>
                            ) : null}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            void (async () => {
                              try {
                                await removeFavoriteProduct(p.id)
                                setFavorites(await fetchFavorites())
                                setStatus('Removed saved product')
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Remove failed')
                              }
                            })()
                          }}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                    {!favorites?.products.length ? (
                      <li className="text-dim">No saved products</li>
                    ) : null}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <h3>No favorites yet</h3>
                <p>
                  Save sellers from public profiles, then open products for the scannable QR.
                </p>
                <Link to="/discover" className="btn btn-secondary btn-sm">
                  Browse Discover
                </Link>
              </div>
            )}
          </section>
        ) : null}

        {tab === 'reviews' ? (
          <section className="dash-panel panel panel-solid stack-md" aria-labelledby="reviews-heading">
            <div className="dash-panel-head">
              <h2 id="reviews-heading">Your reviews</h2>
            </div>
            {reviews.length === 0 ? (
              <div className="empty-state">
                <h3>No reviews yet</h3>
                <p>Reviews you leave on seller profiles appear here.</p>
              </div>
            ) : (
              <ul className="dash-list">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <div>
                      <strong>
                        {r.rating}/5 · {r.status}
                      </strong>
                      <span className="text-dim">{r.body || '(no text)'}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === 'notifications' ? (
          <div className="dash-split">
            <section className="dash-panel panel panel-solid stack-md" aria-labelledby="notes-heading">
              <div className="dash-panel-head">
                <h2 id="notes-heading">In-app notifications</h2>
              </div>
              {notifications.length === 0 ? (
                <div className="empty-state">
                  <h3>No notifications</h3>
                  <p>In-app alerts show up here when available.</p>
                </div>
              ) : (
                <ul className="dash-list">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <div>
                        <strong>
                          {n.title}
                          {!n.isRead ? ' · unread' : ''}
                        </strong>
                        <span className="text-dim">{n.body}</span>
                      </div>
                      {!n.isRead ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            void (async () => {
                              try {
                                await markNotificationRead(n.id)
                                setNotifications((prev) =>
                                  prev.map((item) =>
                                    item.id === n.id ? { ...item, isRead: true } : item,
                                  ),
                                )
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Update failed')
                              }
                            })()
                          }}
                        >
                          Mark read
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="dash-panel panel panel-solid stack-md" aria-labelledby="prefs-heading">
              <div className="dash-panel-head">
                <h2 id="prefs-heading">Preferences</h2>
                {emailNote ? <p className="text-dim">{emailNote}</p> : null}
              </div>
              {(
                [
                  ['notifyNearbySellers', 'New sellers near my ZIP'],
                  ['notifyProductUpdates', 'Product updates'],
                  ['notifyReviewModeration', 'Review moderation updates'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="dash-check">
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                  />
                  <span>{label}</span>
                </label>
              ))}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  void (async () => {
                    try {
                      const data = await updateNotificationPreferences(prefs)
                      setEmailNote(data.emailNotifications ?? null)
                      setStatus('Preferences saved (in-app)')
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Save failed')
                    }
                  })()
                }}
              >
                Save preferences
              </button>
            </section>
          </div>
        ) : null}

        {tab === 'security' ? (
          <div className="dash-split">
            <section className="dash-panel panel panel-solid stack-md" aria-labelledby="password-heading">
              <div className="dash-panel-head">
                <h2 id="password-heading">Password</h2>
              </div>
              <div className="form-row form-row-2">
                <div className="field">
                  <label htmlFor="current-password">Current password</label>
                  <input
                    id="current-password"
                    className="input"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    className="input"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={10}
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void (async () => {
                    try {
                      await changePassword(currentPassword, newPassword)
                      setCurrentPassword('')
                      setNewPassword('')
                      setStatus('Password updated')
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Password change failed')
                    }
                  })()
                }}
              >
                Change password
              </button>
            </section>

            <section className="dash-panel panel panel-accent stack-md" aria-labelledby="verify-heading">
              <div className="dash-panel-head">
                <h2 id="verify-heading">Email verification</h2>
                <p className="text-dim">
                  Outbound email may be unavailable. Requests report delivery status honestly and
                  never pretend mail was sent.
                </p>
              </div>
              <div className="home-cta-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={user.emailVerified}
                  onClick={() => {
                    void (async () => {
                      try {
                        const res = await requestEmailVerification()
                        setStatus(`${res.message} (emailDelivery: ${res.emailDelivery})`)
                        if (res.devEmailVerifyToken) setVerifyToken(res.devEmailVerifyToken)
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Request failed')
                      }
                    })()
                  }}
                >
                  Request verification
                </button>
              </div>
              <div className="field">
                <label htmlFor="verify-token">Verification token</label>
                <input
                  id="verify-token"
                  className="input"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void (async () => {
                    try {
                      await verifyEmail(verifyToken.trim())
                      await refresh()
                      setStatus('Email verified')
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Verify failed')
                    }
                  })()
                }}
              >
                Submit verification token
              </button>
            </section>

            {user.role !== 'admin' ? (
              <section
                className="dash-panel dash-danger panel panel-solid stack-md"
                aria-labelledby="deactivate-heading"
              >
                <div className="dash-panel-head">
                  <h2 id="deactivate-heading">Deactivate account</h2>
                  <p className="text-dim">
                    Destructive action — signs you out and deactivates this account.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-orange btn-sm"
                  onClick={() => {
                    void (async () => {
                      try {
                        await deactivateAccount()
                        await logout()
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Deactivate failed')
                      }
                    })()
                  }}
                >
                  Deactivate account
                </button>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  )
}
