// API client: every network call the app makes goes through here.
// Screens never build URLs or parse HTTP errors themselves.

import { API_URL } from "./config";

export type Seller = {
  id: number;
  name: string;
  zip: string;
  lat: number;
  lng: number;
  description?: string | null;
  publicPhone?: string | null;
  websiteUrl?: string | null;
};

export type NearbySeller = Seller & { miles: number };

export type NearbyResult = {
  center: { zip: string; lat: number; lng: number };
  radiusMiles: number;
  sellers: NearbySeller[];
};

export type ProductSummary = {
  id: number;
  slug: string;
  publicCode: string;
  title: string;
  honeyType: string | null;
  availabilityNotes: string | null;
};

export type Product = {
  id: number;
  sellerId: number;
  slug: string;
  publicCode: string;
  title: string;
  description: string;
  honeyType?: string | null;
  status: string;
  availabilityNotes?: string | null;
  floralSource?: string | null;
  harvestNotes?: string | null;
  originNotes?: string | null;
  batchCode?: string | null;
  originDisclaimer?: string;
};

export type QrResult = {
  product: Product & { publicPath: string };
  seller: { id: number; name: string; zip: string };
  originDisclaimer: string;
};

const TIMEOUT_MS = 8000;

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal: controller.signal });
  } catch {
    throw new Error(`Can't reach the HoneyFinder server at ${API_URL}. Is it running?`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.error ?? `Request failed (HTTP ${res.status})`);
  }
  return body as T;
}

export async function fetchSellers(signal?: AbortSignal): Promise<Seller[]> {
  const data = await getJson<{ sellers: Seller[] }>("/sellers", signal);
  return data.sellers;
}

export function fetchSellersNear(
  zip: string,
  miles: number,
  signal?: AbortSignal,
): Promise<NearbyResult> {
  return getJson<NearbyResult>(
    `/sellers/near?zip=${encodeURIComponent(zip)}&miles=${miles}`,
    signal,
  );
}

export function fetchSeller(id: number, signal?: AbortSignal) {
  return getJson<{ seller: Seller; originDisclaimer: string }>(`/sellers/${id}`, signal);
}

export function fetchSellerProducts(id: number, signal?: AbortSignal, page?: number) {
  const query = page === undefined ? "" : `?page=${page}&limit=100`;
  return getJson<{ products: ProductSummary[]; pagination: { totalPages: number } }>(
    `/sellers/${id}/products${query}`,
    signal,
  );
}

export type CatalogProduct = ProductSummary & { seller: Seller };

export async function fetchCatalogProducts(sellers: Seller[], signal: AbortSignal) {
  async function forSeller(seller: Seller) {
    const entries: CatalogProduct[] = [];
    let page = 1;
    while (!signal.aborted) {
      const { products, pagination } = await fetchSellerProducts(seller.id, signal, page);
      entries.push(...products.map(product => ({ ...product, seller })));
      if (page >= pagination.totalPages) break;
      page++;
    }
    return entries;
  }

  // The public catalog is paginated per seller. Bound parallel reads on mobile.
  const catalog: CatalogProduct[] = [];
  const batchSize = 4;
  for (let i = 0; i < sellers.length && !signal.aborted; i += batchSize) {
    const batch = sellers.slice(i, i + batchSize);
    const entries = await Promise.all(batch.map(forSeller));
    for (const products of entries) catalog.push(...products);
  }
  return catalog;
}

export function fetchProduct(sellerId: number, slug: string, signal?: AbortSignal) {
  return getJson<{ product: Product; seller: { id: number; name: string } }>(
    `/products/${sellerId}/${encodeURIComponent(slug)}`,
    signal,
  );
}

export function fetchQr(code: string, signal?: AbortSignal) {
  return getJson<QrResult>(`/qr/${encodeURIComponent(code)}`, signal);
}
