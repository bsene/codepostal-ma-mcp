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
  const words = text.toUpperCase().split(" ");
  const specific = words.filter((w) => !GENERIC_WORDS.has(w));
  const kept = specific.length > 0 ? specific : words;
  return { words: kept, key: kept.join("") };
}

const index = places.map((place) => ({ place, name: parseName(place.name) }));

export function searchPlace(query: { name: string; city?: string; limit: number }) {
  const wanted = parseName(query.name);
  const city = query.city && parseName(query.city).key;
  const found = index
    .filter(({ place, name }) => name.key === wanted.key && (!city || (place.city && parseName(place.city).key === city)))
    .map(({ place }) => ({ match: "exact", ...place }));
  return { total: found.length, places: found.slice(0, query.limit) };
}
