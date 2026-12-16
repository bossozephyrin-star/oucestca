// The processing chain: video -> clues -> map lookup -> result with honest confidence.

import { fetchTikTokVideo } from "./tiktok.js";
import { extractPlaces } from "./extract.js";
import { geocode } from "./geocode.js";
import { isCityName, norm } from "./rules.js";

const MAX_LOOKUPS = 4; // OpenStreetMap allows 1 request/second: keep searches fast.
const POI_CATEGORIES = new Set([
  "amenity", "shop", "tourism", "leisure", "historic", "building", "craft", "office", "man_made",
]);
const KIND_LABEL = {
  address: "adresse",
  venue: "établissement",
  landmark: "lieu",
  neighbourhood: "quartier",
  city: "ville",
  region: "région",
  country: "pays",
};
const RANK = { sure: 3, probable: 2, uncertain: 1 };
const isSpecific = (p) => p.kind === "venue" || p.kind === "landmark";

const googleMapsUrl = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const queryFor = (p) => [p.name, p.city, p.country].filter(Boolean).join(", ");

export async function analyzeVideo(rawUrl) {
  return locateVideo(await fetchTikTokVideo(rawUrl));
}

/** Everything after the TikTok fetch; separate so it can be tested with sample videos. */
export async function locateVideo(video) {
  const extracted = await extractPlaces(video);
  let places = extracted.places;

  // The creator tagged a location on the video: the strongest clue there is.
  // Some tags are only a city ("Marseille", address: the region): that's an area, not a venue.
  if (video.poi && isCityName(video.poi.name)) {
    const { name, country } = video.poi;
    const tagged = { name, kind: "city", city: null, country, evidence: `Ville taguée sur la vidéo : ${name}`, explicit: true };
    places = [tagged, ...places.filter((p) => norm(p.name) !== norm(name))];
  } else if (video.poi) {
    const tagged = {
      name: video.poi.name,
      kind: "venue",
      city: video.poi.city,
      country: video.poi.country,
      evidence: `Lieu tagué sur la vidéo : ${video.poi.name}`,
      explicit: true,
      tagged: true,
    };
    places = [tagged, ...places.filter((p) => norm(p.name) !== norm(tagged.name))];
    if (video.poi.address) {
      places.splice(1, 0, {
        name: [video.poi.address, video.poi.city, video.poi.country].filter(Boolean).join(", "),
        kind: "address", city: null, country: null, evidence: "adresse du lieu tagué", explicit: true,
      });
    }
  }

  const clues = places.map((p) => {
    const where = [p.city, p.country].filter(Boolean).join(", ");
    return `${p.name} (${KIND_LABEL[p.kind] ?? p.kind}${where ? `, ${where}` : ""}) — « ${p.evidence} »`;
  });
  if (clues.length === 0) clues.push("Aucun indice de lieu dans la légende ni sur la vidéo.");

  const addresses = places.filter((p) => p.kind === "address");
  const venues = places.filter(isSpecific);
  const areas = places.filter((p) => p.kind !== "address" && !isSpecific(p));
  const mainVenue = venues[0] ?? null;

  let lookups = 0;
  const search = async (query) => {
    if (lookups >= MAX_LOOKUPS) return [];
    lookups++;
    try {
      return await geocode(query);
    } catch (err) {
      console.error("Recherche carte échouée :", err?.message ?? err);
      return [];
    }
  };

  const candidates = [];

  // 1. Street addresses: the most precise clue. Name the result after the venue if we have one.
  const foundAddresses = [];
  for (const address of addresses.slice(0, 2)) {
    const hit = (await search(queryFor(address)))[0];
    if (hit) foundAddresses.push({ address, hit });
  }
  for (const [i, { address, hit }] of foundAddresses.entries()) {
    // One venue with several addresses (a chain) keeps its name on each address.
    // Without a venue, OpenStreetMap's name is a house number ("21") or a street unless it's a POI:
    // show the address as written instead.
    let fallback = POI_CATEGORIES.has(hit.category) && hit.category !== "building" ? hit.name : address.name.split(",")[0];
    // "67 RUE DES REMPARTS" (text written on the video) -> "67 Rue Des Remparts".
    if (fallback === fallback.toUpperCase()) fallback = fallback.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, s, c) => s + c.toUpperCase());
    const name = mainVenue && (i === 0 || venues.length === 1) ? mainVenue.name : fallback;
    candidates.push({
      // Several addresses (a chain, a "top 4" video): we can't know which one is filmed.
      confidence: foundAddresses.length > 1 ? "probable" : "sure",
      place: {
        name,
        address: hit.address,
        lat: hit.lat,
        lon: hit.lon,
        osmUrl: hit.osmUrl,
        googleMapsUrl: googleMapsUrl(`${name} ${hit.address}`),
      },
    });
  }
  if (foundAddresses.length > 1) clues.push("Plusieurs adresses dans la légende : la vidéo peut montrer l'une ou l'autre.");

  // 2. Named venues, when no address settled it.
  if (foundAddresses.length === 0) {
    for (const venue of venues.slice(0, 2)) {
      const hits = await search(queryFor(venue));
      const hit = hits[0];
      if (hit) {
        const isPoi = POI_CATEGORIES.has(hit.category);
        const cityOk = !venue.city || norm(hit.address).includes(norm(venue.city));
        let confidence = isPoi && cityOk && venue.explicit ? "sure" : "probable";
        if (!cityOk) confidence = "uncertain";
        const sameName = hits.filter((h) => norm(h.name) === norm(hit.name));
        if (confidence === "sure" && sameName.length > 1) {
          confidence = "probable";
          clues.push(`Plusieurs « ${hit.name} » existent dans cette zone : l'adresse exacte est à vérifier.`);
        }
        candidates.push({
          confidence,
          place: {
            name: venue.name,
            address: hit.address,
            lat: hit.lat,
            lon: hit.lon,
            osmUrl: hit.osmUrl,
            googleMapsUrl: googleMapsUrl(`${venue.name} ${hit.address}`),
          },
        });
        for (const other of sameName.slice(1)) {
          candidates.push({ confidence: "uncertain", place: { name: other.name, address: other.address } });
        }
      } else if (venue.city || venue.tagged) {
        // Not on OpenStreetMap (common for small restaurants): Google Maps will usually find it.
        candidates.push({
          confidence: venue.tagged ? "sure" : "probable",
          place: {
            name: venue.name,
            address: [venue.city, venue.country].filter(Boolean).join(", ") || null,
            osmUrl: null,
            googleMapsUrl: googleMapsUrl(queryFor(venue)),
          },
        });
        clues.push(`« ${venue.name} » n'est pas sur OpenStreetMap : vérifie avec le lien Google Maps.`);
      }
    }
  }

  // 3. Only a city / area.
  if (candidates.length === 0) {
    for (const area of areas.slice(0, 1)) {
      const hit = (await search(queryFor(area)))[0];
      if (!hit) continue;
      candidates.push({
        confidence: area.explicit && (area.kind === "city" || area.kind === "neighbourhood") ? "probable" : "uncertain",
        place: {
          name: hit.name,
          address: hit.address,
          lat: hit.lat,
          lon: hit.lon,
          osmUrl: hit.osmUrl,
          googleMapsUrl: googleMapsUrl(hit.address),
        },
      });
      if (venues.length > 0) clues.push("Les établissements cités n'ont pas été trouvés : seule la ville est sûre.");
    }
  }

  // Best = highest confidence; on a tie keep the clue order (most precise first).
  const ordered = candidates
    .map((c, i) => ({ ...c, i }))
    .sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || a.i - b.i);
  const best = ordered[0] ?? null;

  return {
    video: {
      url: video.url,
      author: video.author,
      caption: video.caption,
      thumbnail: video.thumbnail,
    },
    confidence: best?.confidence ?? "uncertain",
    place: best?.place ?? null,
    alternatives: ordered.slice(1).map((c) => ({ name: c.place.name, address: c.place.address })),
    clues,
    method: extracted.method,
  };
}
