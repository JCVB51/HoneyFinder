/**
 * MapLibre GL JS v6 + Vite worker bootstrap.
 * Call setWorkerUrl once before creating any map instance.
 */
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

let configured = false

export function ensureMapLibreWorker(): void {
  if (configured) return
  setWorkerUrl(workerUrl)
  configured = true
}
