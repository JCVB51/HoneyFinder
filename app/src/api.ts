// API client: every network call the app makes goes through here.
// Keeping this separate from the screens means that screens never build URLs or parse HTTP errors themselves, and that if the API changes, only this file changes

import { API_URL } from "./config";

// Shapes of the JSON the server returns (see server/src/index.js).
export type Seller = {
  id: number;
  name: string;
  zip: string; // the seller's public ZIP code
  lat: number; // approximate public location (storefront? not an exact apiary location)
  lng: number;
};

export type NearbySeller = Seller & { miles: number };

export type NearbyResult = {
  center: { zip: string; lat: number; lng: number };
  radiusMiles: number;
  sellers: NearbySeller[]; // nearest first
};

const TIMEOUT_MS = 8000;

// Fetches JSON from the API and turns every failure into an Error whose message is safe to show the user (SRS 22.4: users should know whether an action succeeded or failed).
async function getJson<T>(path: string): Promise<T> {
  // Give up after TIMEOUT_MS instead of leaving the user waiting forever if the server is unreachable (SRS 24.2).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal: controller.signal });
  } catch {
    throw new Error(`Can't reach the HoneyFinder server at ${API_URL}. Is it running?`);
  } finally {
    clearTimeout(timer);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // The server sends { error: "..." } for 400/404/500 responses.
    throw new Error(body?.error ?? `Request failed (HTTP ${res.status})`);
  }
  return body as T;
}

// All active sellers, for the initial map pins.
export async function fetchSellers(): Promise<Seller[]> {
  const data = await getJson<{ sellers: Seller[] }>("/sellers");
  return data.sellers;
}

// Sellers within `miles` of a ZIP code. Distance is computed by the database, not on the device.
export function fetchSellersNear(zip: string, miles: number): Promise<NearbyResult> {
  return getJson<NearbyResult>(`/sellers/near?zip=${encodeURIComponent(zip)}&miles=${miles}`);
}