// Free, rule-based clue extraction (no AI). Built from what creators actually
// write on food/place TikToks: "📍 Name", street addresses, @mentions of the
// venue's account, "chez X", city hashtags (#lyonfood, #halalmarseille).

/** @typedef {import("./extract.js").Place} Place */

// normalised key -> display name, country
const CITIES = {
  paris: ["Paris", "France"], lyon: ["Lyon", "France"], marseille: ["Marseille", "France"],
  bordeaux: ["Bordeaux", "France"], lille: ["Lille", "France"], toulouse: ["Toulouse", "France"],
  nice: ["Nice", "France"], nantes: ["Nantes", "France"], strasbourg: ["Strasbourg", "France"],
  montpellier: ["Montpellier", "France"], rennes: ["Rennes", "France"], reims: ["Reims", "France"],
  grenoble: ["Grenoble", "France"], dijon: ["Dijon", "France"], angers: ["Angers", "France"],
  metz: ["Metz", "France"], nancy: ["Nancy", "France"], rouen: ["Rouen", "France"],
  toulon: ["Toulon", "France"], avignon: ["Avignon", "France"], aixenprovence: ["Aix-en-Provence", "France"],
  clermontferrand: ["Clermont-Ferrand", "France"], brest: ["Brest", "France"], caen: ["Caen", "France"],
  orleans: ["Orléans", "France"], limoges: ["Limoges", "France"], perpignan: ["Perpignan", "France"],
  annecy: ["Annecy", "France"], cannes: ["Cannes", "France"], biarritz: ["Biarritz", "France"],
  villeurbanne: ["Villeurbanne", "France"], saintetienne: ["Saint-Étienne", "France"],
  lehavre: ["Le Havre", "France"], larochelle: ["La Rochelle", "France"], amiens: ["Amiens", "France"],
  bruxelles: ["Bruxelles", "Belgique"], brussels: ["Bruxelles", "Belgique"], liege: ["Liège", "Belgique"],
  anvers: ["Anvers", "Belgique"], geneve: ["Genève", "Suisse"], lausanne: ["Lausanne", "Suisse"],
  zurich: ["Zurich", "Suisse"], luxembourg: ["Luxembourg", "Luxembourg"], montreal: ["Montréal", "Canada"],
  quebec: ["Québec", "Canada"], london: ["Londres", "Royaume-Uni"], londres: ["Londres", "Royaume-Uni"],
  rome: ["Rome", "Italie"], milan: ["Milan", "Italie"], barcelona: ["Barcelone", "Espagne"],
  barcelone: ["Barcelone", "Espagne"], madrid: ["Madrid", "Espagne"], lisbonne: ["Lisbonne", "Portugal"],
  lisbon: ["Lisbonne", "Portugal"], lisboa: ["Lisbonne", "Portugal"], porto: ["Porto", "Portugal"],
  amsterdam: ["Amsterdam", "Pays-Bas"], berlin: ["Berlin", "Allemagne"], istanbul: ["Istanbul", "Turquie"],
  dubai: ["Dubaï", "Émirats arabes unis"], marrakech: ["Marrakech", "Maroc"], casablanca: ["Casablanca", "Maroc"],
  rabat: ["Rabat", "Maroc"], tanger: ["Tanger", "Maroc"], agadir: ["Agadir", "Maroc"], alger: ["Alger", "Algérie"],
  oran: ["Oran", "Algérie"], tunis: ["Tunis", "Tunisie"], dakar: ["Dakar", "Sénégal"],
  abidjan: ["Abidjan", "Côte d'Ivoire"], kinshasa: ["Kinshasa", "RD Congo"], brazzaville: ["Brazzaville", "Congo"],
  pointenoire: ["Pointe-Noire", "Congo"], douala: ["Douala", "Cameroun"], yaounde: ["Yaoundé", "Cameroun"],
  libreville: ["Libreville", "Gabon"], lome: ["Lomé", "Togo"], cotonou: ["Cotonou", "Bénin"],
  bamako: ["Bamako", "Mali"], ouagadougou: ["Ouagadougou", "Burkina Faso"], conakry: ["Conakry", "Guinée"],
  newyork: ["New York", "États-Unis"], nyc: ["New York", "États-Unis"], tokyo: ["Tokyo", "Japon"],
  bangkok: ["Bangkok", "Thaïlande"],
  // Suburbs that often appear in 📍 lines of chains.
  saintfons: ["Saint-Fons", "France"], venissieux: ["Vénissieux", "France"], bron: ["Bron", "France"],
  vaulxenvelin: ["Vaulx-en-Velin", "France"], aubagne: ["Aubagne", "France"], vitrolles: ["Vitrolles", "France"],
  aixlesbains: ["Aix-les-Bains", "France"], roubaix: ["Roubaix", "France"], tourcoing: ["Tourcoing", "France"],
  merignac: ["Mérignac", "France"], pessac: ["Pessac", "France"], saintdenis: ["Saint-Denis", "France"],
  montreuil: ["Montreuil", "France"], boulognebillancourt: ["Boulogne-Billancourt", "France"],
  ixelles: ["Ixelles", "Belgique"], anderlecht: ["Anderlecht", "Belgique"],
};

const COUNTRIES = new Set(
  [...Object.values(CITIES).map(([, c]) => c), "France", "Belgium", "Belgie", "Switzerland", "Morocco", "Italy",
    "Spain", "Portugal", "Germany", "UK", "USA", "Canada", "Europe", "Afrique", "Africa"]
    .map((c) => c.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "")),
);

// Postcode prefix -> city, for the big French cities (75011 -> Paris).
const POSTCODE_CITY = [
  [/^75\d{3}$/, "paris"], [/^6900\d$/, "lyon"], [/^130\d{2}$/, "marseille"], [/^330\d{2}$/, "bordeaux"],
  [/^590\d{2}$/, "lille"], [/^310\d{2}$/, "toulouse"], [/^060\d{2}$/, "nice"], [/^440\d{2}$/, "nantes"],
  [/^670\d{2}$/, "strasbourg"], [/^340\d{2}$/, "montpellier"],
];

const STREET =
  "(?:rue|avenue|av\\.?|boulevard|bd|blvd|quai|place|pl\\.?|route|rte|chemin|all[ée]e|cours|impasse|passage|" +
  "square|faubourg|fbg|promenade|esplanade|chauss[ée]e|parvis|galerie|street|road)";
const ADDRESS_RE = new RegExp(
  `(?:^|[^\\p{L}\\d])(\\d{1,4}\\s*(?:bis|ter)?\\s*,?\\s+${STREET}\\s+[^\\n📍#@|•]{2,90})`,
  "giu",
);
// Belgian / Swiss style: number after the street, 4-digit postcode ("Chaussée d'Anvers 8, 1000 Bruxelles").
const ADDRESS_AFTER_RE = new RegExp(
  `(?:^|[^\\p{L}\\d])(${STREET}\\s+[^\\n📍#@|•,\\d]{2,60}?\\s+\\d{1,4}\\s*(?:bis|ter|[a-z])?\\s*,\\s*\\d{4}\\s+[\\p{L}'’-]+)`,
  "giu",
);
// A street with no number but a postcode or city: "📍 Rue des Docks, 13002 Marseille".
const STREET_START = new RegExp(`^${STREET}\\s`, "iu");
// Labels written before the name after a 📍: "📍 Adresse : …", "📍 C'est la Tour d'Argent".
const PIN_PREFIX = /^(?:adresse|address|lieu|location|o[uù]|c\s*[´'’]\s*est|it'?s)\s*:?\s*/iu;
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;
const VENUE_WORDS =
  /\b(resto|restaurant|restau|caf[ée]|coffee|bar|bistro|brasserie|pizzeria|boulangerie|p[âa]tisserie|burger|snack|grill|kebab|sushi|bakery|brunch|tacos|cantine)\b/i;
const NOT_A_VENUE = /\b(food|foodie|eats|guide|sortir|adresses?|bonplan|gourmand|blog|vlog|reco|tv)\b/i;
// Common hashtags that are never a place name, even if they repeat caption words.
const GENERIC_TAGS = new Set([
  "pourtoi", "foryou", "foryoupage", "fyp", "restaurant", "decouverte", "bonneadresse", "food", "foodie",
  "foodtiktok", "brunch", "halal", "halalfood", "streetfood", "viral", "tiktokfood", "bonplan", "adressefood",
]);
// Words that describe a kind of place or food (incl. nationality adjectives: congolais, italienne…).
const CATEGORY_WORD = new RegExp(
  "^(restaurant|restau|resto|bar|cafe|coffee|cuisine|food|street|brunch|halal|vegan|vege|snack|fast|" +
  "boulangerie|patisserie|pizzeria|burger|grill|traiteur|bistro|brasserie|lounge|rooftop|le|la|les|de|du|des|" +
  "et|en|a|au|aux|\\p{L}+(?:ais|aise|ain|aine|ien|ienne|ois|oise|ique|ais))$",
  "u",
);
const GENERIC_START = /^(le |la |les |un |une |des |du |mon |ma |mes |ton |ta |top |pov|meilleur|best|the best)/i;

export function norm(s) {
  return (s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
const squash = (s) => norm(s).replace(/[^a-z0-9]/g, "");
const stripEmoji = (s) => s.replace(EMOJI_RE, " ").replace(/\s+/g, " ").trim();

/** True when the whole name is a known city ("Marseille"), not a venue. */
export const isCityName = (name) => Boolean(CITIES[squash(name)]);

/** Words of a text that are known cities, e.g. "à Lyon" -> lyon. Requires a capital to avoid "nice food". */
function citiesInText(text) {
  const found = [];
  for (const m of text.matchAll(/\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)?/gu)) {
    const key = squash(m[0]);
    if (CITIES[key]) found.push(key);
    else {
      const first = squash(m[0].split(/[ -]/)[0]);
      if (CITIES[first]) found.push(first);
    }
  }
  return found;
}

function cityInHashtag(tag) {
  const t = squash(tag);
  for (const key of Object.keys(CITIES)) {
    if (key.length >= 5 ? t.includes(key) : t === key || t.startsWith(key) || t.endsWith(key)) return key;
  }
  return null;
}

/** Cut an address match down to "24 Rue des Trois Rois, 13006 Marseille". */
function cleanAddress(raw) {
  let a = stripEmoji(raw)
    .replace(/\s+(?:à|in)\s+(?=\p{Lu})/gu, ", ") // "19 rue du Cirque à Lille" -> "19 rue du Cirque, Lille"
    .split(/\s+(?:et|and|&)\s+\d/i)[0]
    .split(/[!?;]|\s[-–]\s|\s{2,}|\.\s/)[0]
    .trim();
  const withPostcode = a.match(/^(.*?\b\d{5}\b(?:[ ,]+\p{Lu}[\p{L}'’-]*(?:[ -]\p{Lu}[\p{L}'’-]*)*)?)/u);
  if (withPostcode) a = withPostcode[1];
  else {
    // No postcode: stop at the first lowercase word that can't be part of a street name.
    const words = a.split(" ");
    const keep = [];
    for (const [i, w] of words.entries()) {
      if (i > 3 && /^(ouvert|formule|horaires|tous|tel|t[ée]l|r[ée]serv|ferm[ée]|du|au|avec|pour|c'est|qui|et)$/i.test(w)) break;
      keep.push(w);
    }
    a = keep.slice(0, 9).join(" ");
  }
  return a.replace(/[,.\s]+$/, "");
}

/** Remove a trailing city / arrondissement from a venue name: "Chalyamba Lyon 7e" -> "Chalyamba". */
function stripTrailingCity(name) {
  const words = name.split(" ");
  while (words.length > 1) {
    const last = words[words.length - 1];
    if (/^\d{1,2}(e|er|eme|ème)?$/i.test(last) || /^\d{5}$/.test(last) || CITIES[squash(last)]) words.pop();
    else break;
  }
  return words.join(" ");
}

/** @returns {Place[]} */
export function extractWithRules(video) {
  const captionLines = (video.lines?.length ? video.lines : (video.caption ?? "").split(/\n+/)).filter(Boolean);
  const stickerLines = (video.stickers ?? []).flatMap((s) => s.split(/\n+/)).filter(Boolean);
  const allLines = [...captionLines, ...stickerLines];
  const fullText = allLines.join("\n");

  // ---- City context: hashtags, "à Lyon", postcodes.
  const cityVotes = new Map();
  const vote = (key, weight) => key && cityVotes.set(key, (cityVotes.get(key) ?? 0) + weight);
  // Hashtags count at most 2 per city: one video can carry 15 #lyonfood-style tags for reach.
  const tagVotes = new Map();
  for (const tag of video.hashtags ?? []) {
    const key = cityInHashtag(tag);
    if (key) tagVotes.set(key, Math.min(2, (tagVotes.get(key) ?? 0) + 1));
  }
  for (const [key, n] of tagVotes) vote(key, n);
  for (const key of citiesInText(fullText)) vote(key, 2);
  // The city written on the 📍 / address line is where the place is.
  for (const line of allLines) {
    if (!line.includes("📍") && !/\b\d{4,5}\b/.test(line)) continue;
    for (const key of citiesInText(line.replace(/#[\p{L}\p{N}_]+/gu, " "))) vote(key, 4);
  }
  for (const m of fullText.matchAll(/\b(\d{5})\b/g)) {
    for (const [re, key] of POSTCODE_CITY) if (re.test(m[1])) vote(key, 3);
  }
  const cityKey = [...cityVotes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const [bigCity, country] = cityKey ? CITIES[cityKey] : [null, null];

  // A more precise locality: "à Bron" (a suburb not in our list) or "Paris 17eme".
  let cityName = bigCity;
  const arrondissement = bigCity && fullText.match(
    new RegExp(`\\b${bigCity}\\s*(\\d{1,2})\\s*(?:e|er|eme|ème)\\b`, "iu"),
  );
  if (arrondissement) cityName = `${bigCity} ${arrondissement[1]}e`;
  const locality = fullText.match(/(?:^|\s)(?:à|in)\s+(\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)?)\b/u);
  if (locality && !CITIES[squash(locality[1])] && !/^(La|Le|Les|Tout|Toi|Vous|Nous|Moi)$/.test(locality[1])) {
    cityName = bigCity ? `${locality[1]}, ${bigCity}` : locality[1];
  }

  const addresses = [];
  const venues = [];
  const seen = new Set();
  const addVenue = (name, evidence, explicit) => {
    let clean = stripTrailingCity(stripEmoji(name).replace(/^[\s:,.-]+|[\s:,.-]+$/g, ""))
      .replace(/(\p{L})\d{2,5}$/u, "$1"); // "dessert &cie69" -> "dessert &cie" (department number)
    // "LeBissoByLion" -> "Le Bisso By Lion"
    if (!clean.includes(" ") && /\p{Ll}\p{Lu}/u.test(clean)) clean = clean.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
    const key = squash(clean);
    if (clean.length < 2 || clean.length > 60 || seen.has(key) || CITIES[key]) return;
    seen.add(key);
    venues.push({ name: clean, kind: "venue", city: cityName, country, evidence: evidence.trim(), explicit });
  };

  // ---- 1. Street addresses ("📍 12 quai Victor Augagneur 69003").
  // "144 Rue de Rome, 13006 et 8 Route des Trois Lucs" -> two addresses.
  const addAddress = (address, line) => {
    const key = squash(address);
    if (address.length < 8 || seen.has(key)) return;
    seen.add(key);
    const hasCity = /\b\d{4,5}\b/.test(address) || citiesInText(address).length > 0;
    addresses.push({
      name: address,
      kind: "address",
      city: hasCity ? null : cityName,
      country: hasCity ? null : country,
      evidence: stripEmoji(line).slice(0, 120),
      explicit: true,
    });
  };
  const addressParts = allLines.flatMap((line) => line.split(/\s+(?:et|and|&|\/)\s+(?=\d)/i));
  for (const line of addressParts) {
    for (const m of line.matchAll(ADDRESS_RE)) addAddress(cleanAddress(m[1]), line);
    for (const m of line.matchAll(ADDRESS_AFTER_RE)) addAddress(stripEmoji(m[1]).replace(/[,.\s]+$/, ""), line);
  }

  // ---- 2. "📍 Name" (pin before or after the name, in the caption or on screen).
  for (const line of allLines) {
    if (!line.includes("📍")) continue;
    for (const [i, part] of line.split("📍").entries()) {
      // Text after a pin, or the text right before a pin that ends the line.
      const isAfter = i > 0;
      const isBeforeTrailingPin = i === 0 && line.trim().endsWith("📍");
      if (!isAfter && !isBeforeTrailingPin) continue;
      let text = stripEmoji(part).split(/[#@|]/)[0].trim().replace(PIN_PREFIX, "");
      // "la Tour d'Argent" after removing "C'est" -> "La Tour d'Argent".
      text = text.replace(/^(l[ae]s?)\s/u, (m) => m[0].toUpperCase() + m.slice(1));
      // "La Tour d'Argent, 75005 Paris": the name is what comes before the postcode / city.
      if (!STREET_START.test(text)) text = text.split(/\s*,\s*(?=\d{4,5}\b|\p{Lu}[\p{L}'’-]+\s*$)/u)[0];
      if (!text || new RegExp(`^\\d{1,4}\\s*(?:bis|ter)?\\s*,?\\s+${STREET}\\b`, "iu").test(text)) continue;
      if (STREET_START.test(text)) {
        // A street with no number: keep it as an address when it names its city or postcode.
        const street = cleanAddress(text);
        if (/\b\d{4,5}\b/.test(street) || citiesInText(street).length > 0) addAddress(street, line);
        continue;
      }
      if (/^\d{5}\b/.test(text)) continue;
      // "Lyon 3", "Marseille" -> city, already counted.
      if (CITIES[squash(stripTrailingCity(text))] || citiesInText(text).length > 0 && GENERIC_START.test(text)) continue;
      if (GENERIC_START.test(text) && !/^(?:[Ll]e|[Ll]a|[Ll]es) \p{Lu}/u.test(text)) continue;
      text = text.split(/[,–-]\s/)[0];
      if (!/^[\p{Lu}\d]/u.test(text)) continue; // names start with a capital
      addVenue(text, `📍 ${text}`, true);
    }
  }

  // ---- 3. "chez X", "Direction X", "at X".
  // Case-sensitive on purpose: the name after "chez" must start with a capital or a digit ("chez 21 Blanche").
  for (const m of fullText.matchAll(
    /(?<![\p{L}\d])(?:[Cc]hez|[Dd]irection|[Aa]t|[Aa]u restaurant|[Aa]u resto)\s+((?:\p{Lu}[\p{L}'’&-]*|\d{1,4}(?=\s\p{Lu}))(?:\s(?:\p{Lu}[\p{L}'’&-]*|&|de|du|des|la|le|d'\p{Lu}[\p{L}'’-]*))*)/gu,
  )) {
    // "Comme Chez Soi": a capital "Chez" after a capitalised word is part of a name, not "chez X".
    const before = fullText.slice(0, m.index).match(/(\S+)\s*$/)?.[1] ?? "";
    if (m[0].startsWith("Chez") && /^@?\p{Lu}/u.test(before)) continue;
    addVenue(m[1], m[0], true);
  }

  // ---- 3c. "Marseille, Le petit Pavillon, restaurant et plage": a name next to a city, between commas.
  for (const line of captionLines) {
    const segments = stripEmoji(line.replace(/#[\p{L}\p{N}_]+|@\S+/gu, " ")).split(/\s*,\s*/).map((s) => s.trim());
    for (const [i, seg] of segments.entries()) {
      if (!CITIES[squash(seg)]) continue;
      for (const candidate of [segments[i + 1], segments[i - 1]]) {
        if (!candidate || !/^\p{Lu}/u.test(candidate) || CITIES[squash(candidate)] || COUNTRIES.has(squash(candidate))) continue;
        const words = candidate.split(/\s+/);
        if (words.length > 5 || /^(top|meilleur|best|pov|la meilleure|le meilleur)\b/iu.test(candidate)) continue;
        if (words.every((w) => CATEGORY_WORD.test(norm(w)))) continue;
        addVenue(candidate, `${seg}, ${candidate}`, true);
      }
    }
  }

  // ---- 3b. A hashtag that spells out words of the caption: "villa keraa … #villakeraa".
  const words = stripEmoji(captionLines.join(" ").replace(/#[\p{L}\p{N}_]+|@\S+/gu, " "))
    .split(/\s+/)
    .filter(Boolean);
  for (const tag of video.hashtags ?? []) {
    const t = squash(tag);
    if (t.length < 5 || cityInHashtag(tag) === t || GENERIC_TAGS.has(t)) continue;
    for (let size = 1; size <= 5; size++) {
      for (let i = 0; i + size <= words.length; i++) {
        const phrase = words.slice(i, i + size).join(" ");
        if (squash(phrase) !== t) continue;
        // One word is a name only when written like a brand: "MyKoffee", "PADDO".
        if (size === 1 && !/\p{Ll}\p{Lu}|^\p{Lu}{3,}$/u.test(phrase.replace(/[^\p{L}]/gu, ""))) continue;
        // "restaurant congolais", "cuisine africaine": a category, not a name.
        if (phrase.split(" ").every((w) => CATEGORY_WORD.test(norm(w)))) continue;
        // "villa keraa" -> "Villa Keraa" when written all lowercase.
        const name = phrase === phrase.toLowerCase()
          ? phrase.replace(/(^|\s)(\p{L})/gu, (m, s, c) => s + c.toUpperCase())
          : phrase;
        addVenue(name, `${phrase} … #${tag}`, true);
      }
    }
  }

  // ---- 4. Accounts mentioned in the caption (often the venue's own account).
  for (const mention of video.mentions ?? []) {
    if (NOT_A_VENUE.test(mention.name) || NOT_A_VENUE.test(mention.account)) continue;
    addVenue(mention.name, `@${mention.name}`, false);
  }

  // ---- 5. The author itself is a venue (e.g. a restaurant posting its own video).
  const authorText = `${video.authorName ?? ""} ${video.author ?? ""}`;
  if (VENUE_WORDS.test(authorText.replace(/[._]/g, " ")) && !NOT_A_VENUE.test(authorText.replace(/[._]/g, " "))) {
    addVenue(video.authorName || video.author, `Compte @${video.author}`, false);
  }

  /** @type {Place[]} */
  const places = [...addresses, ...venues];
  if (cityKey) {
    places.push({
      name: cityName,
      kind: "city",
      city: null,
      country,
      evidence: `ville la plus citée (${[...cityVotes.keys()].map((k) => CITIES[k][0]).join(", ")})`,
      explicit: cityVotes.get(cityKey) >= 2,
    });
  }
  return places.slice(0, 8);
}
