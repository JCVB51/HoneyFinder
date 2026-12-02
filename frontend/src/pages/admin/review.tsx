import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import StatusBadge from '../../components/StatusBadge'
import {
  fetchAdminApplications,
  fetchAdminReports,
  resolveAdminReport,
  setAdminSellerStatus,
} from '../../api/client'

const TABS = [
  { id: 'applications', label: 'Seller applications' },
  { id: 'reports', label: 'Reported content' },
] as const

type TabId = (typeof TABS)[number]['id']

export default function AdminReview() {
  const { user, loading } = useAuth()
  const [tab, setTab] = useState<TabId>('applications')
  const [apps, setApps] = useState<
    Awaited<ReturnType<typeof fetchAdminApplications>>['applications']
  >([])
  const [reports, setReports] = useState<
    Awaited<ReturnType<typeof fetchAdminReports>>['reports']
  >([])
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function reload() {
    if (tab === 'applications') {
      const data = await fetchAdminApplications('pending_review')
      setApps(data.applications)
    } else {
      const data = await fetchAdminReports('open')
      setReports(data.reports)
    }
  }

  useEffect(() => {
    if (!user || user.role !== 'admin') return
    let cancelled = false
    ;(async () => {
      try {
        if (tab === 'applications') {
          const data = await fetchAdminApplications('pending_review')
          if (!cancelled) setApps(data.applications)
        } else {
          const data = await fetchAdminReports('open')
          if (!cancelled) setReports(data.reports)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, tab])

  if (loading) {
    return (
      <main className="workspace">
        <div className="container status-block">Loading admin…</div>
      </main>
    )
  }

  if (!user || user.role !== 'admin') {
    return (
      <main className="workspace">
        <div className="container panel panel-solid empty-gate">
          <h1>Admin review</h1>
          <p className="section-copy">Admin credentials are required. There is no public admin signup.</p>
          <Link to="/sign-in" className="btn btn-primary btn-sm">
            Sign in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="workspace">
      <div className="container">
        <header className="workspace-header page-section-enter">
          <div>
            <p className="eyebrow">Admin</p>
            <h1>Review & moderation</h1>
            <div className="workspace-meta">
              <StatusBadge tone="magenta">Admin</StatusBadge>
              <span className="text-dim">Seller applications and open reports</span>
            </div>
          </div>
        </header>

        {error ? (
          <p className="text-orange" role="alert">
            {error}
          </p>
        ) : null}
        {status ? (
          <p className="text-dim" role="status">
            {status}
          </p>
        ) : null}

        <nav className="workspace-nav" aria-label="Admin sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'applications' ? (
          <div className="panel panel-solid">
            {apps.length === 0 ? (
              <div className="empty-state">
                <h2>No pending applications</h2>
                <p>New seller submissions for review will appear here.</p>
              </div>
            ) : (
              <ul className="muted-list">
                {apps.map((a) => (
                  <li key={a.id}>
                    <strong>{a.businessName}</strong> · ZIP {a.zip} ·{' '}
                    {a.ownerEmail ?? 'no owner email'}
                    <div className="home-cta-row" style={{ marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await setAdminSellerStatus(a.id, 'approved', true)
                              setStatus(`Approved ${a.businessName}`)
                              await reload()
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Approve failed')
                            }
                          })()
                        }}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await setAdminSellerStatus(a.id, 'rejected', false)
                              setStatus(`Rejected ${a.businessName}`)
                              await reload()
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Reject failed')
                            }
                          })()
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {tab === 'reports' ? (
          <div className="panel panel-solid">
            {reports.length === 0 ? (
              <div className="empty-state">
                <h2>No open reports</h2>
                <p>Reported listings awaiting moderation will show up here.</p>
              </div>
            ) : (
              <ul className="muted-list">
                {reports.map((r) => (
                  <li key={r.id}>
                    #{r.id} · {r.reason} · {r.details || 'no details'}
                    <div className="home-cta-row" style={{ marginTop: '0.5rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await resolveAdminReport(r.id, 'resolved')
                              setStatus(`Resolved report #${r.id}`)
                              await reload()
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Resolve failed')
                            }
                          })()
                        }}
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          void (async () => {
                            try {
                              await resolveAdminReport(r.id, 'dismissed')
                              setStatus(`Dismissed report #${r.id}`)
                              await reload()
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Dismiss failed')
                            }
                          })()
                        }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </main>
  )
}
