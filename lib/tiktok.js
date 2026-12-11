// Fetch the public information of a TikTok video.
//
// TikTok's official oEmbed endpoint no longer returns the caption (only an
// embed iframe), so we read the data that the public video page embeds in its
// HTML (__UNIVERSAL_DATA_FOR_REHYDRATION__): caption, author, location tag,
// text stickers. This page format can change at any time and TikTok may block
// datacenter IPs: for production, plan a paid data provider as a fallback.

const TIKTOK_HOSTS = ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"];
const SHORT_HOSTS = ["vm.tiktok.com", "vt.tiktok.com"];
const TIMEOUT_MS = 10000;
const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Accepts only TikTok links, so the server never fetches arbitrary URLs. */
export function parseTikTokUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new UserError("Ce lien n'est pas valide.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UserError("Ce lien n'est pas valide.");
  }
  if (!TIKTOK_HOSTS.includes(url.hostname.toLowerCase())) {
    throw new UserError("Pour l'instant, seuls les liens TikTok sont acceptés.");
  }
  url.protocol = "https:";
  return url;
}

/** Short links (vm.tiktok.com/xxx) redirect to the full video URL. */
async function resolveShortLink(url) {
  if (!SHORT_HOSTS.includes(url.hostname.toLowerCase())) return url;
  let res;
  try {
    res = await fetch(url, { redirect: "follow", headers: BROWSER_HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new UserError("TikTok ne répond pas. Réessaie dans un instant.", 502);
  }
  const finalUrl = new URL(res.url);
  return parseTikTokUrl(finalUrl.origin + finalUrl.pathname); // the redirect must stay on TikTok
}

function videoIdFrom(url) {
  const match = url.pathname.match(/\/(?:video|photo)\/(\d{6,25})/);
  if (!match) {
    throw new UserError("Ce lien TikTok ne pointe pas vers une vidéo. Copie le lien depuis le bouton « Partager ».");
  }
  return match[1];
}

function readPageData(html) {
  const match = html.match(
    /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  if (!match) return null;
  try {
    return JSON.parse(match[1])?.__DEFAULT_SCOPE__?.["webapp.video-detail"] ?? null;
  } catch {
    return null;
  }
}

function cleanText(value, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** The location tag a creator can add to a video ("📍 Nom du lieu" under the video). */
function readPoi(item) {
  const poi = item.poi;
  if (!poi || typeof poi !== "object" || !poi.name) return null;
  return {
    name: cleanText(poi.name, 150),
    address: cleanText(poi.address, 200) || null,
    city: cleanText(poi.city, 100) || null,
    region: cleanText(poi.province, 100) || null,
    country: cleanText(poi.country, 100) || null,
  };
}

/**
 * @returns {Promise<{ url: string, id: string, caption: string, lines: string[], hashtags: string[],
 *   mentions: Array<{name: string, account: string}>,
 *   author: string|null, authorName: string|null, thumbnail: string|null,
 *   poi: null|{name: string, address: string|null, city: string|null, region: string|null, country: string|null},
 *   stickers: string[], countryCode: string|null }>}
 */
export async function fetchTikTokVideo(rawUrl) {
  const url = await resolveShortLink(parseTikTokUrl(rawUrl));
  const id = videoIdFrom(url);
  const cached = videoCache.get(id);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.video;

  const video = parseItem(await fetchVideoItem(url, id), id, url);
  if (videoCache.size > 2000) videoCache.clear();
  videoCache.set(id, { at: Date.now(), video });
  return video;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const RETRY_DELAYS_MS = [1500, 4000];
const videoCache = new Map(); // video id -> { at, video }
let sessionCookie = ""; // TikTok's ttwid cookie, reused across requests

function rememberCookie(res) {
  const match = (res.headers.get("set-cookie") ?? "").match(/ttwid=([^;]+)/);
  if (match) sessionCookie = `ttwid=${match[1]}`;
}

/**
 * TikTok rate-limits anonymous page reads: after a few requests it returns an
 * empty item or a small anti-bot page. Retry a couple of times before giving up.
 */
async function fetchVideoItem(url, id) {
  const pageUrl = `https://www.tiktok.com${url.pathname.replace(/\/$/, "")}`;
  let sawEmptyItem = false;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt - 1]));
    let res;
    try {
      res = await fetch(pageUrl, {
        headers: { ...BROWSER_HEADERS, ...(sessionCookie ? { Cookie: sessionCookie } : {}) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      continue;
    }
    rememberCookie(res);
    if (!res.ok) continue;

    const detail = readPageData(await res.text());
    if (!detail) continue; // anti-bot page
    const item = detail.itemInfo?.itemStruct;
    if (detail.statusCode === 0 && item?.id === id) return item;
    sawEmptyItem = true; // private, deleted… or rate-limited: TikTok answers the same way
  }

  if (sawEmptyItem) {
    throw new UserError(
      "TikTok n'a pas donné les infos de cette vidéo : elle est peut-être privée ou supprimée. Sinon, réessaie dans une minute.",
      404,
    );
  }
  throw new UserError("TikTok bloque les lectures pour le moment. Réessaie dans une minute.", 503);
}

function parseItem(item, id) {

  const caption = cleanText(item.desc, 2200);
  const hashtags = Array.isArray(item.textExtra)
    ? item.textExtra.map((t) => t.hashtagName).filter(Boolean)
    : [...caption.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]);

  const stickers = (Array.isArray(item.stickersOnItem) ? item.stickersOnItem : [])
    .flatMap((s) => (Array.isArray(s.stickerText) ? s.stickerText : []))
    .map((t) => cleanText(t, 200))
    .filter(Boolean)
    .slice(0, 10);

  // The caption split into its original lines (item.desc has the line breaks removed).
  const lines = (Array.isArray(item.contents) ? item.contents : [])
    .map((c) => cleanText(c?.desc, 500))
    .filter(Boolean);

  // Accounts mentioned in the caption, e.g. "@Le brasier" -> account le.brasier0.
  const mentions = (Array.isArray(item.textExtra) ? item.textExtra : [])
    .filter((t) => t.type === 0 && t.userUniqueId)
    .map((t) => {
      let text = caption.slice(t.start, t.end);
      if (!text.startsWith("@")) text = Array.from(caption).slice(t.start, t.end).join(""); // offsets in code points
      return {
        name: text.startsWith("@") ? text.slice(1).trim() : t.userUniqueId,
        account: t.userUniqueId,
      };
    })
    .filter((m) => m.account !== item.author?.uniqueId)
    .slice(0, 10);

  const cover = item.video?.cover || item.video?.originCover || null;

  return {
    url: `https://www.tiktok.com/@${item.author?.uniqueId ?? "_"}/video/${id}`,
    id,
    caption,
    lines: lines.length > 0 ? lines : caption.split(/\n+/),
    hashtags,
    mentions,
    author: item.author?.uniqueId || null,
    authorName: item.author?.nickname || null,
    thumbnail: typeof cover === "string" && cover.startsWith("https://") ? cover : null,
    poi: readPoi(item),
    stickers,
    countryCode: cleanText(item.locationCreated, 4) || null,
  };
}
