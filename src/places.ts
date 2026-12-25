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
