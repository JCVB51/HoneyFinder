import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
} from 'maplibre-gl'
import type { ErrorEvent as MapLibreErrorEvent } from 'maplibre-gl'
import type { NearbySeller, Seller } from '../api/client'
import { prefersReducedMotion } from '../lib/displayText'
import { ensureMapLibreWorker } from '../map/maplibreSetup'
import { buildRasterBasemapStyle, getMapTileUrl, isDefaultOsmTileUrl } from '../map/tiles'

type SellerMapProps = {
  sellers: Array<Seller | NearbySeller>
  center?: { lat: number; lng: number } | null
  activeId?: number | null
  onSelect?: (id: number) => void
}

type PlotPoint = {
  id: number
  lat: number
  lng: number
  sellers: Array<Seller | NearbySeller>
}

function hasMiles(s: Seller | NearbySeller): s is NearbySeller {
  return 'miles' in s && typeof s.miles === 'number'
}

/** Cluster sellers that share nearly-identical coordinates (true overlap), not visual guesswork. */
function clusterByCoordinates(sellers: Array<Seller | NearbySeller>): PlotPoint[] {
  const groups: PlotPoint[] = []
  // ~150–200m — collapses ZIP-centroid twins without relocating distinct sellers
  const eps = 0.002

  for (const seller of sellers) {
    const lat = Number(seller.lat)
    const lng = Number(seller.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue

    const existing = groups.find(
      (g) => Math.abs(g.lat - lat) < eps && Math.abs(g.lng - lng) < eps,
    )
    if (existing) {
      existing.sellers.push(seller)
      // Keep mean of clustered coordinates so the pin stays on the true shared point
      const n = existing.sellers.length
      existing.lat = existing.lat + (lat - existing.lat) / n
      existing.lng = existing.lng + (lng - existing.lng) / n
    } else {
      groups.push({ id: seller.id, lat, lng, sellers: [seller] })
    }
  }
  return groups
}

function createPinElement(active: boolean, point: PlotPoint) {
  const el = document.createElement('button')
  el.type = 'button'
  // MapLibre attaches transform + position:absolute to THIS element.
  // Never put CSS `position: relative` or `transform` on .hf-map-pin.
  el.className = `hf-map-pin${active ? ' is-active' : ''}${point.sellers.length > 1 ? ' is-cluster' : ''}`
  el.setAttribute('aria-pressed', active ? 'true' : 'false')

  const primary = point.sellers[0]
  const label =
    point.sellers.length > 1
      ? `${point.sellers.length} sellers near ZIP ${primary.zip}, approximate location`
      : `${primary.name}, ZIP ${primary.zip}, approximate location${
          hasMiles(primary) ? `, ${primary.miles.toFixed(1)} miles away` : ''
        }`
  el.setAttribute('aria-label', label)
  el.title = label

  const inner = document.createElement('span')
  inner.className = 'hf-map-pin-inner'
  inner.setAttribute('aria-hidden', 'true')
  inner.innerHTML = `
    <svg class="hf-map-pin-svg" viewBox="0 0 32 42" width="32" height="42" focusable="false">
      <path class="hf-map-pin-body" d="M16 1.5c-7 0-12.5 5.4-12.5 12.2 0 8.6 10.2 24.2 11.7 26.4a1 1 0 0 0 1.6 0C18.3 37.9 28.5 22.3 28.5 13.7 28.5 6.9 23 1.5 16 1.5z"/>
      <circle class="hf-map-pin-core" cx="16" cy="14" r="5.2"/>
    </svg>
    ${point.sellers.length > 1 ? `<span class="hf-map-pin-count">${point.sellers.length}</span>` : ''}
  `
  el.appendChild(inner)
  return el
}

function buildPopupContent(point: PlotPoint) {
  const root = document.createElement('div')
  root.className = 'hf-map-popup-body'

  if (point.sellers.length === 1) {
    const seller = point.sellers[0]
    const title = document.createElement('strong')
    title.textContent = seller.name
    root.appendChild(title)

    const meta = document.createElement('p')
    meta.className = 'hf-map-popup-meta'
    meta.textContent = hasMiles(seller)
      ? `ZIP ${seller.zip} · ${seller.miles.toFixed(1)} mi`
      : `ZIP ${seller.zip}`
    root.appendChild(meta)
  } else {
    const title = document.createElement('strong')
    title.textContent = `${point.sellers.length} sellers at this pin`
    root.appendChild(title)
    const list = document.createElement('ul')
    list.className = 'hf-map-popup-list'
    for (const seller of point.sellers) {
      const li = document.createElement('li')
      const link = document.createElement('a')
      link.href = `/sellers/${seller.id}`
      link.textContent = seller.name
      li.appendChild(link)
      list.appendChild(li)
    }
    root.appendChild(list)
  }

  const note = document.createElement('p')
  note.className = 'hf-map-popup-note'
  note.textContent = 'Approximate pin · not a street address'
  root.appendChild(note)

  if (point.sellers.length === 1) {
    const link = document.createElement('a')
    link.href = `/sellers/${point.sellers[0].id}`
    link.className = 'hf-map-popup-link'
    link.textContent = 'View profile'
    root.appendChild(link)
  }

  return root
}

export default function SellerMap({ sellers, center, activeId, onSelect }: SellerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef(new globalThis.Map<number, Marker>())
  const centerMarkerRef = useRef<Marker | null>(null)
  const popupRef = useRef<Popup | null>(null)
  const onSelectRef = useRef(onSelect)
  const pointsRef = useRef<PlotPoint[]>([])
  const [tileError, setTileError] = useState<string | null>(null)
  const [mapReady, setMapReady] = useState(false)

  const centerLat = center?.lat ?? null
  const centerLng = center?.lng ?? null
  const plotPoints = useMemo(() => clusterByCoordinates(sellers), [sellers])

  const hasPlot =
    plotPoints.length > 0 ||
    (centerLat != null &&
      centerLng != null &&
      Number.isFinite(centerLat) &&
      Number.isFinite(centerLng))

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    pointsRef.current = plotPoints
  }, [plotPoints])

  useEffect(() => {
    if (!hasPlot || tileError || !containerRef.current) {
      return
    }

    ensureMapLibreWorker()
    setMapReady(false)

    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildRasterBasemapStyle(getMapTileUrl()),
      // MapLibre expects [longitude, latitude]
      center: centerLat != null && centerLng != null ? [centerLng, centerLat] : [-119.0187, 35.3733],
      zoom: 9,
      minZoom: 3,
      maxZoom: 16,
      renderWorldCopies: false,
      attributionControl: {
        compact: false,
        customAttribution: isDefaultOsmTileUrl()
          ? 'Prototype tiles · © OpenStreetMap contributors'
          : '© OpenStreetMap contributors',
      },
      refreshExpiredTiles: true,
      maxTileCacheSize: 100,
      fadeDuration: 0,
    })

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    mapRef.current = map

    const destroyMap = () => {
      popupRef.current?.remove()
      popupRef.current = null
      const markers = markersRef.current
      for (const marker of markers.values()) marker.remove()
      markers.clear()
      centerMarkerRef.current?.remove()
      centerMarkerRef.current = null
      if (mapRef.current === map) {
        map.remove()
        mapRef.current = null
      }
      setMapReady(false)
    }

    const onLoad = () => setMapReady(true)
    const onError = (event: MapLibreErrorEvent) => {
      const message = event.error?.message ?? 'Basemap tiles failed to load'
      if (/tile|raster|fetch|network|failed|ajax|load/i.test(message)) {
        destroyMap()
        setTileError(
          'Map tiles could not be loaded (prototype OpenStreetMap tiles are best-effort). Seller results remain available in the list.',
        )
      }
    }

    map.on('load', onLoad)
    map.on('error', onError)

    return () => {
      map.off('load', onLoad)
      map.off('error', onError)
      destroyMap()
    }
  }, [hasPlot, centerLat, centerLng, tileError])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || tileError) return

    const markers = markersRef.current
    for (const marker of markers.values()) marker.remove()
    markers.clear()
    centerMarkerRef.current?.remove()
    centerMarkerRef.current = null
    popupRef.current?.remove()
    popupRef.current = null

    const bounds = new LngLatBounds()
    let hasBoundPoint = false

    if (centerLat != null && centerLng != null) {
      const centerEl = document.createElement('div')
      centerEl.className = 'map-center-marker'
      centerEl.title = 'Search center (ZIP)'
      centerEl.setAttribute('aria-hidden', 'true')
      centerMarkerRef.current = new Marker({ element: centerEl, anchor: 'center' })
        .setLngLat([centerLng, centerLat])
        .addTo(map)
      bounds.extend([centerLng, centerLat])
      hasBoundPoint = true
    }

    for (const point of plotPoints) {
      const el = createPinElement(false, point)
      el.addEventListener('click', (event) => {
        event.stopPropagation()
        onSelectRef.current?.(point.sellers[0].id)
      })
      el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelectRef.current?.(point.sellers[0].id)
        }
      })

      const marker = new Marker({ element: el, anchor: 'bottom', offset: [0, 0] })
        .setLngLat([point.lng, point.lat])
        .addTo(map)
      // Index every seller id in the cluster to the same marker for selection sync
      for (const seller of point.sellers) {
        markers.set(seller.id, marker)
      }
      bounds.extend([point.lng, point.lat])
      hasBoundPoint = true
    }

    if (hasBoundPoint) {
      map.resize()
      if (plotPoints.length === 0 && centerLat != null && centerLng != null) {
        map.jumpTo({ center: [centerLng, centerLat], zoom: 10 })
      } else {
        map.fitBounds(bounds, { padding: 64, maxZoom: 12, duration: 0 })
      }
    }

    return () => {
      popupRef.current?.remove()
      popupRef.current = null
      for (const marker of markers.values()) marker.remove()
      markers.clear()
      centerMarkerRef.current?.remove()
      centerMarkerRef.current = null
    }
  }, [plotPoints, centerLat, centerLng, mapReady, tileError])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || tileError) return

    for (const [id, marker] of markersRef.current) {
      const el = marker.getElement()
      const point = pointsRef.current.find((p) => p.sellers.some((s) => s.id === id))
      const active =
        activeId != null && (id === activeId || point?.sellers.some((s) => s.id === activeId) === true)
      el.classList.toggle('is-active', active)
      el.setAttribute('aria-pressed', active ? 'true' : 'false')
    }

    popupRef.current?.remove()
    popupRef.current = null

    if (activeId == null) return
    const selected = markersRef.current.get(activeId)
    const point = pointsRef.current.find((p) => p.sellers.some((s) => s.id === activeId))
    if (!selected || !point) return

    const { lng, lat } = selected.getLngLat()
    const popup = new Popup({
      closeButton: true,
      closeOnClick: false,
      offset: 22,
      maxWidth: '280px',
      className: 'hf-map-popup',
      anchor: 'bottom',
    })
      .setLngLat([lng, lat])
      .setDOMContent(buildPopupContent(point))
      .addTo(map)
    popupRef.current = popup

    map.easeTo({
      center: [lng, lat],
      duration: prefersReducedMotion() ? 0 : 320,
      offset: [0, -40],
    })
  }, [activeId, mapReady, tileError, plotPoints])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    map.resize()
  }, [mapReady, plotPoints.length])

  if (!hasPlot) {
    return (
      <div className="map-panel map-panel-empty" role="status">
        <div className="map-empty-message">
          <h2>No map points yet</h2>
          <p>Search by ZIP to center the map, or wait for seller coordinates from the API.</p>
        </div>
      </div>
    )
  }

  if (tileError) {
    return (
      <div className="map-panel map-panel-empty" role="alert">
        <div className="map-empty-message">
          <h2>Map tiles unavailable</h2>
          <p>{tileError}</p>
          <p className="text-dim" style={{ marginTop: '0.65rem' }}>
            Use the seller list — locations are approximate and still listed there.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '0.85rem' }}
            onClick={() => setTileError(null)}
          >
            Retry map tiles
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="map-panel">
      <div ref={containerRef} className="map-canvas" role="region" aria-label="Seller map" />
      <div className="map-legend">Approximate ZIP pins · not street addresses</div>
    </div>
  )
}
