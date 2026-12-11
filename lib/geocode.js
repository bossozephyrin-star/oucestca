// Look up places on OpenStreetMap (Nominatim). Free, no key.
// Usage policy: max 1 request per second, identify the app in the User-Agent.
// https://operations.osmfoundation.org/policies/nominatim/

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = process.env.GEOCODER_USER_AGENT || "RechercheVideo-prototype/0.1";
const MIN_INTERVAL_MS = 1100;
const TIMEOUT_MS = 8000;

const cache = new Map(); // query -> results
let lastCall = 0;
let queue = Promise.resolve();

/** Serialise calls so the whole server stays under 1 request per second. */
function throttled(fn) {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

/**
 * @returns {Promise<Array<{ name: string, address: string, lat: number, lon: number,
 *   category: string, type: string, importance: number, osmUrl: string }>>}
 */
export async function geocode(query) {
  const key = query.trim().toLowerCase();
  if (!key) return [];
  if (cache.has(key)) return cache.get(key);

  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "3",
    addressdetails: "1",
    "accept-language": "fr",
  });

  const results = await throttled(async () => {
    const res = await fetch(`${ENDPOINT}?${params}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    return res.json();
  });

  const mapped = results.map((r) => ({
    name: r.name || r.display_name.split(",")[0],
    address: r.display_name,
    lat: Number(r.lat),
    lon: Number(r.lon),
    category: r.category,
    type: r.type,
    importance: r.importance ?? 0,
    city: r.address?.city || r.address?.town || r.address?.village || null,
    country: r.address?.country || null,
    osmUrl: `https://www.openstreetmap.org/${r.osm_type}/${r.osm_id}`,
  }));

  if (cache.size > 5000) cache.clear();
  cache.set(key, mapped);
  return mapped;
}
