import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

type Place = { kind: string; code: string; name: string; city?: string; province?: string; match?: string };
type Answer = { source: string; total: number; places: Place[]; note?: string };

const client = new Client({ name: "test", version: "0" });
// Set SERVER_NODE and SERVER_ENTRY to run the same tests against an installed package.
const command = process.env.SERVER_NODE ?? process.execPath;
const entry = process.env.SERVER_ENTRY ?? "src/server.ts";
before(() => client.connect(new StdioClientTransport({ command, args: [entry] })));
after(() => client.close());

async function call(name: string, args: Record<string, unknown>): Promise<Answer> {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, JSON.stringify(result.content));
  return result.structuredContent as Answer;
}

test("lookup_code returns every place that shares a code, with its source", async () => {
  const answer = await call("lookup_code", { code: "22472" });
  assert.deepEqual(answer.places, [
    { kind: "locality", code: "22472", name: "ABACHKOU", province: "AZILAL", region: "BENI MELLAL KHENIFRA" },
    { kind: "post_office", code: "22472", name: "ABACHKOU", province: "AZILAL" },
  ]);
  assert.match(answer.source, /Poste Maroc.*2018/);
});

test("lookup_code shows 20 places by default and always the full total", async () => {
  // 24000 covers a large part of El Jadida.
  const byDefault = await call("lookup_code", { code: "24000" });
  assert.equal(byDefault.places.length, 20);
  assert.equal(byDefault.total, 92);
  const three = await call("lookup_code", { code: "24000", limit: 3 });
  assert.equal(three.places.length, 3);
  assert.equal(three.total, 92);
});

test("lookup_code says an unknown code is missing from the 2018 data, not invalid", async () => {
  const answer = await call("lookup_code", { code: "99999" });
  assert.equal(answer.total, 0);
  assert.match(answer.note ?? "", /not in the 2018 data/);
});

test("lookup_code rejects anything that is not five digits", async () => {
  for (const code of ["2000", "200000", "2000A", ""]) {
    const result = await client.callTool({ name: "lookup_code", arguments: { code } });
    assert.equal(result.isError, true, code);
  }
});

const names = (answer: Answer) => answer.places.map((p) => `${p.name} ${p.code}`);

test("search_place finds a neighbourhood without its generic word and returns every code", async () => {
  const answer = await call("search_place", { name: "Maarif", city: "Casablanca" });
  assert.deepEqual(names(answer).slice(0, 2), ["QUARTIER MAARIF 20330", "QUARTIER MAARIF 20370"]);
  assert.deepEqual(answer.places.slice(0, 2).map((p) => p.match), ["exact", "exact"]);
});

test("search_place ignores case, accents, spaces, hyphens and apostrophes", async () => {
  // The source writes MDIQ here, and M'DIQ-FNIDEQ or M'DIQ FNIDEQ for the province.
  for (const name of ["M'diq", "m-diq", "MDIQ", "M’DIQ"]) {
    assert.ok(names(await call("search_place", { name })).includes("MDIQ 93200"), name);
  }
  assert.deepEqual(names(await call("search_place", { name: "Ben Slimane" })), names(await call("search_place", { name: "Benslimane" })));
  const accented = await call("search_place", { name: "Guéliz", city: "Marrakech" });
  assert.equal(names(accented)[0], "QUARTIER GUELIZ 40000");
});

test("search_place lists exact matches first, then names that contain the words", async () => {
  const answer = await call("search_place", { name: "Guéliz", city: "Marrakech" });
  assert.deepEqual(names(answer), ["QUARTIER GUELIZ 40000", "QUARTIER JBEL GUELIZ 40010"]);
  assert.deepEqual(answer.places.map((p) => p.match), ["exact", "partial"]);
});

test("search_place marks small typos as approximate", async () => {
  const answer = await call("search_place", { name: "Guiliz", city: "Marrakech" });
  assert.deepEqual(names(answer), ["QUARTIER GUELIZ 40000"]);
  assert.equal(answer.places[0]?.match, "approximate");
  // KHENIFRA and KENITRA are different cities, two letters apart.
  assert.ok(!names(await call("search_place", { name: "Khenifra" })).some((n) => n.startsWith("KENITRA")));
});

test("search_place treats Y and I as the same letter", async () => {
  // Hay Riad in Rabat is published as RYAD BAS and RYAD HAUT.
  const answer = await call("search_place", { name: "Hay Riad", city: "Rabat" });
  assert.deepEqual(names(answer), ["QUARTIER RYAD BAS 10100", "QUARTIER RYAD HAUT 10110", "RABAT RYAD 10104"]);
});

test("search_place keeps the generic word when only a number or letter is left", async () => {
  const answer = await call("search_place", { name: "Secteur 10", city: "Rabat" });
  assert.equal(names(answer)[0], "SECTEUR 10 10100");
  assert.deepEqual(answer.places.filter((p) => !p.name.includes("SECTEUR")), []);
});

test("search_place asks for a neighbourhood when given only a multi-code city", async () => {
  for (const query of [{ name: "Casablanca" }, { name: "El Jadida" }, { name: "Casablanca", city: "Casablanca" }, { name: "Marrakesh" }]) {
    const answer = await call("search_place", query);
    assert.equal(answer.total, 0, query.name);
    assert.match(answer.note ?? "", /neighbourhood/, query.name);
  }
});

test("search_place does not mistake a real locality for a misspelled city", async () => {
  const answer = await call("search_place", { name: "Berkine" });
  assert.equal(answer.places[0]?.name, "BERKINE");
  assert.equal(answer.places[0]?.match, "exact");
});

test("search_place filters by province across spellings, for every kind of place", async () => {
  const locality = await call("search_place", { name: "Sidi Moussa", province: "Taroudant" });
  assert.ok(names(locality).includes("SIDI MOUSSA 83384"));
  assert.ok(!names(locality).includes("SIDI MOUSSA 43036"));
  // Published under the province spelled TAROUDANNT.
  assert.ok(names(await call("search_place", { name: "Taroudant Medina", province: "Taroudant" })).includes("TAROUDANT MEDINA 83002"));
  const neighbourhood = await call("search_place", { name: "Akkari", province: "Rabat" });
  assert.ok(names(neighbourhood).includes("QUARTIER AKKARI 10050"));
});

test("search_place filters by city for post offices, and accepts a misspelled city", async () => {
  // Post offices have no city of their own, only a name and a province.
  assert.ok(names(await call("search_place", { name: "Akkari", city: "Rabat" })).includes("RABAT AKKARI 10052"));
  assert.equal(names(await call("search_place", { name: "Gueliz", city: "Marrakesh" }))[0], "QUARTIER GUELIZ 40000");
});

test("search_place explains an empty result, including names it cannot read", async () => {
  assert.match((await call("search_place", { name: "Zzyzxville" })).note ?? "", /No match/);
  assert.match((await call("search_place", { name: "الدار البيضاء" })).note ?? "", /Latin/);
  for (const name of ["", "  ", "!?"]) assert.equal((await call("search_place", { name })).total, 0, name);
});

test("search_place finds a neighbourhood named after a multi-code city", async () => {
  assert.equal(names(await call("search_place", { name: "Quartier Sale", city: "Sale" }))[0], "QUARTIER SALE 11110");
});

test("search_place recognises a multi-code city under its usual spellings", async () => {
  // The city is published as MOHAMMADIA, its province as MOHAMMEDIA.
  for (const query of [{ name: "Mohammedia" }, { name: "Marrakesh", city: "Marrakech" }, { name: "Marrakech", city: "Marrakesh" }]) {
    assert.match((await call("search_place", query)).note ?? "", /neighbourhood/, JSON.stringify(query));
  }
});

test("search_place does not ignore a city or province it cannot read", async () => {
  for (const filter of [{ city: "!" }, { province: "الرباط" }]) {
    const answer = await call("search_place", { name: "Maarif", ...filter });
    assert.equal(answer.total, 0);
    assert.match(answer.note ?? "", /Latin/);
  }
});
