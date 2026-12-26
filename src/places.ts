import { readFileSync } from "node:fs";

export type Place = {
  kind: string;
  code: string;
  name: string;
  city?: string;
  province: string;
  region?: string;
};

// Read at runtime so the path works from both src/ and dist/.
const places: Place[] = JSON.parse(readFileSync(new URL("../data/places.json", import.meta.url), "utf8"));

// `total` counts every match, so callers can tell when the list was cut.
function firstPlaces<T extends Place>(found: T[], limit: number) {
  return { total: found.length, places: found.slice(0, limit) };
}

function noPlaces(note: string) {
  return { total: 0, places: [], note };
}

export function lookupCode(code: string, limit: number) {
  const found = places.filter((p) => p.code === code);
  if (found.length === 0) {
    return noPlaces(`${code} is not in the 2018 data. It may be newer, so this does not prove it is invalid.`);
  }
  return firstPlaces(found, limit);
}

// Words the source puts in front of neighbourhood names and people often leave out.
const GENERIC_WORDS = new Set(
  "QUARTIER HAY LOT LOTISSEMENT RESIDENCE BLOC DOUAR DERB IMMEUBLE IMM CITE SECTEUR".split(" "),
);

// `key` leaves generic words out, `fullKey` keeps them.
type Name = { words: string[]; key: string; fullKey: string };

function parseName(text: string): Name {
  // Transliterations mix Y and I: RIAD is published as RYAD in Rabat.
  const foldY = (w: string) => w.replaceAll("Y", "I");
  const words = text
    .normalize("NFD")
    .replace(/[\p{M}'’`]/gu, "")
    .toUpperCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const specific = words.filter((w) => !GENERIC_WORDS.has(w));
  const kept = (specific.some((w) => w.length >= 3) ? specific : words).map(foldY);
  return { words: kept, key: kept.join(""), fullKey: words.map(foldY).join("") };
}

// Best match first.
const MATCHES = ["exact", "partial", "approximate"] as const;
type Match = (typeof MATCHES)[number];

function compare(wanted: Name, name: Name): Match | undefined {
  if (name.key === wanted.key) return "exact";
  if (wanted.words.every((w) => name.words.includes(w))) return "partial";
  if (wanted.key.length >= 5 && name.key.includes(wanted.key)) return "partial";
  if (isTypo(wanted.key, name.key)) return "approximate";
  return undefined;
}

// Short names are too close to each other to guess: TAZA and TATA are both provinces.
function isTypo(a: string, b: string): boolean {
  const allowed = a.length < 5 ? 0 : a.length < 10 ? 1 : 2;
  return Math.abs(a.length - b.length) <= allowed && editDistance(a, b) <= allowed;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(substitution, previous[j]! + 1, current[j - 1]! + 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

const index = places.map((place) => ({ place, name: parseName(place.name) }));

type City = { name: string; province: string; keys: string[] };

const cities: City[] = [...new Map(places.flatMap((p) => (p.city ? [[p.city, p.province] as const] : [])))].map(
  ([name, province]) => {
    const key = parseName(name).fullKey;
    const provinceKey = parseName(province).fullKey;
    // MOHAMMADIA is the city and MOHAMMEDIA its province: accept both spellings.
    return { name, province, keys: isTypo(key, provinceKey) ? [key, provinceKey] : [key] };
  },
);

const cityNamed = (name: Name) => cities.find((c) => c.keys.includes(name.fullKey));
const cityMisspelled = (name: Name) => cities.find((c) => c.keys.some((k) => isTypo(name.fullKey, k)));

// Only neighbourhoods name their city. Other places are matched on their name or province.
function isInCity(place: Place, city: Name): boolean {
  const candidates = place.city ? [place.city] : [place.name, place.province];
  return candidates.some((c) => compare(city, parseName(c)));
}

function askForNeighbourhood(city: string) {
  const note = `${city} has a different postal code for each neighbourhood. Ask which neighbourhood, then search for it with city "${city}".`;
  return noPlaces(note);
}

type Filters = { city?: Name; province?: Name };

// Whether the filters add nothing to the city itself, so the query is only "this city".
function onlyNames(city: City, filters: Filters): boolean {
  const filterCity = filters.city && (cityNamed(filters.city) ?? cityMisspelled(filters.city));
  if (filters.city && filterCity !== city) return false;
  return !filters.province || compare(filters.province, parseName(city.province)) !== undefined;
}

function isInside(place: Place, { city, province }: Filters): boolean {
  if (province && !compare(province, parseName(place.province))) return false;
  return !city || isInCity(place, city);
}

type Found = { match: Match } & Place;

function byRelevance(a: Found, b: Found): number {
  return (
    MATCHES.indexOf(a.match) - MATCHES.indexOf(b.match) ||
    Number(a.kind === "post_office") - Number(b.kind === "post_office") ||
    a.name.length - b.name.length
  );
}

function findPlaces(wanted: Name, filters: Filters): Found[] {
  return index
    .filter(({ place }) => isInside(place, filters))
    .flatMap(({ place, name }) => {
      const match = compare(wanted, name);
      return match ? [{ match, ...place }] : [];
    })
    .sort(byRelevance);
}

const isLatin = (name: Name) => /[A-Z0-9]/.test(name.key);

export function searchPlace(query: { name: string; city?: string; province?: string; limit: number }) {
  const wanted = parseName(query.name);
  const filters: Filters = {
    city: query.city ? parseName(query.city) : undefined,
    province: query.province ? parseName(query.province) : undefined,
  };
  if (![wanted, filters.city, filters.province].every((n) => !n || isLatin(n))) {
    return noPlaces("Names are published in Latin script only. Transliterate the name to French spelling and search again.");
  }

  const namedCity = cityNamed(wanted);
  if (namedCity && onlyNames(namedCity, filters)) return askForNeighbourhood(namedCity.name);

  const found = findPlaces(wanted, filters);
  if (found.some((p) => p.match !== "approximate")) return firstPlaces(found, query.limit);

  // Only guesses are left, and a misspelled city is the likeliest one.
  const misspelledCity = cityMisspelled(wanted);
  if (misspelledCity && onlyNames(misspelledCity, filters)) return askForNeighbourhood(misspelledCity.name);

  if (found.length === 0) {
    return noPlaces("No match in the 2018 data. Try another spelling, a shorter name, or no city or province.");
  }
  return firstPlaces(found, query.limit);
}
