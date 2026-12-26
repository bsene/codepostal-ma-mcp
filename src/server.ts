#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { lookupCode, searchPlace } from "./places.ts";

const SOURCE = "Poste Maroc via data.gov.ma, 2018 files (ODbL)";

function answer(result: object) {
  const structuredContent = { source: SOURCE, ...result };
  return { content: [{ type: "text" as const, text: JSON.stringify(structuredContent) }], structuredContent };
}

const limit = z.number().int().min(1).max(100).default(20).describe("Maximum number of places to return");

serveStdio(() => {
  const server = new McpServer({ name: "codepostal-ma", version: "0.1.0" });
  server.registerTool(
    "lookup_code",
    {
      description: "List the places covered by a Moroccan postal code: localities, neighbourhoods and post offices.",
      inputSchema: z.object({ code: z.string().regex(/^\d{5}$/, "A Moroccan postal code has five digits"), limit }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ code, limit }) => answer(lookupCode(code, limit)),
  );
  server.registerTool(
    "search_place",
    {
      description: "Find the postal codes of a Moroccan locality, neighbourhood or post office by name.",
      inputSchema: z.object({ name: z.string(), city: z.string().optional(), province: z.string().optional(), limit }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (query) => answer(searchPlace(query)),
  );
  return server;
});
