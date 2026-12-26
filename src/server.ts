#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { lookupCode, searchPlace } from "./places.ts";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
const SOURCE = "Poste Maroc via data.gov.ma, 2018 files (ODbL)";

function answer(result: object) {
  const structuredContent = { source: SOURCE, ...result };
  return { content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }], structuredContent };
}

const limit = z.number().int().min(1).max(100).default(20).describe("Maximum number of places to return");

serveStdio(() => {
  const server = new McpServer({ name: "codepostal-ma", version });
  server.registerTool(
    "lookup_code",
    {
      description: "List the places that share a Moroccan postal code: localities, neighbourhoods and post offices. Data is from 2018.",
      inputSchema: z.object({ code: z.string().regex(/^\d{5}$/, "A Moroccan postal code has five digits"), limit }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ code, limit }) => answer(lookupCode(code, limit)),
  );
  server.registerTool(
    "search_place",
    {
      description:
        "Find Moroccan postal codes by place name. Use French spelling in Latin script. Several places or codes can match: " +
        "ask the user to choose instead of guessing, and confirm approximate matches. A post office code belongs to the office, " +
        "so prefer a locality or neighbourhood for a home address. Data is from 2018.",
      inputSchema: z.object({
        name: z.string().max(100).describe("Locality, neighbourhood or post office, such as Maarif or Benslimane"),
        city: z.string().max(100).optional().describe("City of the neighbourhood, such as Casablanca"),
        province: z.string().max(100).optional().describe("Province or prefecture, such as Taroudant"),
        limit,
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (query) => answer(searchPlace(query)),
  );
  return server;
});
