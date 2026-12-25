import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

type Place = { kind: string; code: string; name: string; city?: string; province?: string; match?: string };
type Answer = { source: string; total: number; places: Place[]; note?: string };

const client = new Client({ name: "test", version: "0" });
before(() => client.connect(new StdioClientTransport({ command: process.execPath, args: ["src/server.ts"] })));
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
