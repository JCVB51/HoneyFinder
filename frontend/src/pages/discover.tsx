import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  fetchSellers,
  fetchSellersNear,
  type NearbyResult,
  type Seller,
} from '../api/client'
import SearchForm from '../components/SearchForm'
import SellerCard from '../components/SellerCard'
import SellerMap from '../components/SellerMap'
import { friendlyApiError, prefersReducedMotion } from '../lib/displayText'

type ViewMode = 'list' | 'map' | 'both'

type SearchState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; near: NearbyResult | null; allSellers: Seller[] }

function initialView(): ViewMode {
  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 959px)').matches) {
    return 'list'
  }
  return 'both'
}

export default function Discover() {
  const [params, setParams] = useSearchParams()
  const zip = params.get('zip') ?? ''
  const milesRaw = Number(params.get('miles') || 10)
  const miles = Number.isFinite(milesRaw) && milesRaw > 0 ? milesRaw : 10

  const [view, setView] = useState<ViewMode>(initialView)
  const [search, setSearch] = useState<SearchState>({ status: 'loading' })
  const [activeId, setActiveId] = useState<number | null>(null)
  const [zipFilter, setZipFilter] = useState('')
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    ;(async () => {
      try {
        if (zip) {
          const result = await fetchSellersNear(zip, miles)
          if (controller.signal.aborted) return
          setSearch({ status: 'ok', near: result, allSellers: [] })
        } else {
          const sellers = await fetchSellers()
          if (controller.signal.aborted) return
          setSearch({ status: 'ok', near: null, allSellers: sellers })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setSearch({
          status: 'error',
          message: friendlyApiError(err instanceof Error ? err.message : 'Search failed'),
        })
      }
    })()

    return () => {
      controller.abort()
    }
  }, [zip, miles, retryToken])

  function handleSearch(nextZip: string, nextMiles: number) {
    setActiveId(null)
    setSearch({ status: 'loading' })
    setParams({ zip: nextZip, miles: String(nextMiles) })
  }

  function handleRetry() {
    setActiveId(null)
    setSearch({ status: 'loading' })
    setRetryToken((n) => n + 1)
  }

  const near = search.status === 'ok' ? search.near : null

  const filtered = useMemo(() => {
    const sellers = search.status === 'ok' ? (search.near?.sellers ?? search.allSellers) : []
    const q = zipFilter.trim()
    if (!q) return sellers
    return sellers.filter(
      (s) => s.zip.includes(q) || s.name.toLowerCase().includes(q.toLowerCase()),
    )
  }, [search, zipFilter])

  const selectedId =
    activeId != null && filtered.some((s) => s.id === activeId) ? activeId : null

  useEffect(() => {
    if (selectedId == null) return
    const card = document.getElementById(`seller-card-${selectedId}`)
    card?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }, [selectedId])

  const showMap = view === 'map' || view === 'both'
  const showList = true
  const listIsCompanion = view === 'map'

  const resultSummary = near
    ? `${filtered.length} seller${filtered.length === 1 ? '' : 's'} within ${near.radiusMiles} mi of ZIP ${near.center.zip}`
    : `${filtered.length} active seller${filtered.length === 1 ? '' : 's'}`

  return (
    <main className="discover-page">
      <div className="discover-top">
        <div className="container">
          <header className="discover-intro">
            <p className="eyebrow">Public discovery</p>
            <div className="discover-intro-row">
              <div>
                <h1>Find sellers near you</h1>
                <p className="lede">
                  Browse without an account. Map pins use API coordinates as approximate locations —
                  the list stays available on every view.
                </p>
              </div>
              {search.status === 'ok' ? (
                <div className="discover-count-chip" role="status" aria-live="polite">
                  <span className="discover-count-number">{filtered.length}</span>
                  <span className="discover-count-label">
                    {near ? `within ${near.radiusMiles} mi` : 'active listings'}
                  </span>
                </div>
              ) : null}
            </div>
          </header>

          <div className="discover-control-board">
            <div className="discover-search-block">
              <h2 className="discover-control-label">Search</h2>
              <SearchForm
                key={`${zip}-${miles}`}
                idPrefix="discover"
                initialZip={zip}
                initialMiles={miles}
                navigateOnSubmit={false}
                onSearch={handleSearch}
                submitLabel="Search"
              />
            </div>

            <div className="discover-tools-block">
              <div className="field discover-filter-field">
                <label htmlFor="client-filter">Filter results</label>
                <input
                  id="client-filter"
                  className="input"
                  placeholder="Name or ZIP"
                  value={zipFilter}
                  onChange={(e) => setZipFilter(e.target.value)}
                />
              </div>

              <div className="discover-view-block">
                <p className="discover-control-label" id="view-mode-label">
                  View
                </p>
                <div
                  className="view-toggle"
                  role="group"
                  aria-labelledby="view-mode-label"
                >
                  <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
                    List
                  </button>
                  <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>
                    Map
                  </button>
                  <button type="button" aria-pressed={view === 'both'} onClick={() => setView('both')}>
                    Split
                  </button>
                </div>
              </div>
            </div>
          </div>

          {search.status === 'ok' ? (
            <p className="discover-result-line">
              <strong>{resultSummary}</strong>
              {!zip ? ' · enter a ZIP to search by distance' : ' · pin locations are approximate'}
              {listIsCompanion ? ' · seller list stays below the map' : null}
            </p>
          ) : null}
        </div>
      </div>

      <div className="container discover-body">
        {search.status === 'loading' ? (
          <div className="status-block" role="status">
            Searching sellers…
          </div>
        ) : null}

        {search.status === 'error' ? (
          <div className="status-block error" role="alert">
            <h2>Search unavailable</h2>
            <p>{search.message}</p>
            <p className="text-dim" style={{ marginTop: '0.75rem' }}>
              Try again once the API is running, or{' '}
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetry}>
                retry
              </button>
            </p>
          </div>
        ) : null}

        {search.status === 'ok' ? (
          <>
            <div
              className={`discover-layout${showMap && !listIsCompanion ? ' has-map' : ''}${
                listIsCompanion ? ' map-priority' : ''
              }${!showMap ? ' list-only' : ''}`}
            >
              {showMap ? (
                <div className="discover-map-column">
                  {filtered.length === 0 && !near?.center ? (
                    <div className="empty-state">
                      <h2>No sellers to map</h2>
                      <p>Widen the radius or clear the filter.</p>
                    </div>
                  ) : (
                    <SellerMap
                      sellers={filtered}
                      center={near?.center ?? null}
                      activeId={selectedId}
                      onSelect={setActiveId}
                    />
                  )}
                </div>
              ) : null}

              {showList ? (
                <div
                  className={`seller-list${listIsCompanion ? ' seller-list-companion' : ''}`}
                  role="listbox"
                  aria-label="Seller results"
                  aria-live="polite"
                >
                  {listIsCompanion ? (
                    <p className="seller-list-companion-label">Seller list</p>
                  ) : null}
                  {filtered.length === 0 ? (
                    <div className="empty-state">
                      <h2>No sellers match</h2>
                      <p>Widen the radius or clear the name/ZIP filter.</p>
                    </div>
                  ) : (
                    filtered.map((s, index) => (
                      <div
                        key={s.id}
                        className="seller-card-enter"
                        style={{ animationDelay: prefersReducedMotion() ? '0ms' : `${Math.min(index, 8) * 40}ms` }}
                      >
                        <SellerCard
                          seller={s}
                          selected={selectedId === s.id}
                          onSelect={setActiveId}
                        />
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            {selectedId ? (
              <p className="discover-selected">
                Selected:{' '}
                <Link to={`/sellers/${selectedId}`}>
                  {filtered.find((s) => s.id === selectedId)?.name ?? `Seller #${selectedId}`}
                </Link>
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </main>
  )
}