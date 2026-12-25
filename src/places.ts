import data from "../data/places.json" with { type: "json" };

export type Place = {
  kind: string;
  code: string;
  name: string;
  city?: string;
  province?: string;
  region?: string;
};

const places: Place[] = data;

export function lookupCode(code: string, limit: number) {
  const found = places.filter((p) => p.code === code);
  if (found.length === 0) {
    return { total: 0, places: [], note: `${code} is not in the 2018 data. It may be newer, so this does not prove it is invalid.` };
  }
  return { total: found.length, places: found.slice(0, limit) };
}

// Words the source puts in front of neighbourhood names and people often leave out.
const GENERIC_WORDS = new Set(
  "QUARTIER HAY LOT LOTISSEMENT RESIDENCE BLOC DOUAR DERB IMMEUBLE IMM CITE SECTEUR".split(" "),
);

type Name = { words: string[]; key: string };

function parseName(text: string): Name {
  const words = text
    .normalize("NFD")
    .replace(/[\p{M}'’`]/gu, "")
    .toUpperCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const specific = words.filter((w) => !GENERIC_WORDS.has(w));
  const kept = specific.length > 0 ? specific : words;
  return { words: kept, key: kept.join("") };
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

export function searchPlace(query: { name: string; city?: string; limit: number }) {
  const wanted = parseName(query.name);
  const city = query.city && parseName(query.city).key;
  const found = index
    .filter(({ place }) => !city || (place.city && parseName(place.city).key === city))
    .map(({ place, name }) => ({ match: compare(wanted, name), place }))
    .filter((m) => m.match !== undefined)
    .sort((a, b) => MATCHES.indexOf(a.match!) - MATCHES.indexOf(b.match!) || a.place.name.length - b.place.name.length)
    .map(({ match, place }) => ({ match, ...place }));
  return { total: found.length, places: found.slice(0, query.limit) };
}
