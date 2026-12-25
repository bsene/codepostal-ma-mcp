import assert from "node:assert/strict";
import { test } from "node:test";
import places from "../data/places.json" with { type: "json" };

// Expected counts come from the published spreadsheets (docs/research/postal-code-data.md).
test("the converted data keeps every published postal code", () => {
  const codes = (kind: string) => new Set(places.filter((p) => p.kind === kind).map((p) => p.code)).size;
  assert.equal(codes("locality"), 1770);
  assert.equal(codes("neighbourhood"), 279);
  assert.equal(codes("post_office"), 2037);
  assert.equal(new Set(places.map((p) => p.code)).size, 2899);
  assert.deepEqual(places.filter((p) => !/^\d{5}$/.test(p.code)), []);
  assert.equal(new Set(places.map((p) => JSON.stringify(p))).size, places.length, "repeated rows");
});

test("names contain only single ordinary spaces", () => {
  const untidy = places.filter((p) => Object.values<string>(p).some((v) => /[^\S ]| {2}|^ | $/.test(v)));
  assert.deepEqual(untidy, []);
});

test("neighbourhoods carry the province and region of their city", () => {
  const temara = places.find((p) => p.kind === "neighbourhood" && p.city === "TEMARA");
  assert.equal(temara?.province, "SKHIRATE TEMARA");
  assert.equal(temara?.region, "RABAT SALE KENITRA");
  assert.deepEqual(places.filter((p) => !p.province), []);
});
