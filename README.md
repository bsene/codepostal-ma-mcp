# codepostal-ma-mcp

An MCP server that looks up Moroccan postal codes. It runs locally and works offline.

## Tools

| Tool | Use it to |
| --- | --- |
| `lookup_code` | list the places that share a five-digit code |
| `search_place` | find the codes of a locality, neighbourhood or post office, optionally within a `city` or `province` |

Search ignores case, accents and punctuation, tolerates small typos, and returns every match instead of picking one. Names must be in Latin script.

## Setup

Requires Node 20 or later. For Claude Code:

```sh
claude mcp add codepostal-ma -- npx -y codepostal-ma-mcp
```

For other MCP clients:

```json
{
  "mcpServers": {
    "codepostal-ma": { "command": "npx", "args": ["-y", "codepostal-ma-mcp"] }
  }
}
```

## Development

Requires Node 26, which runs the TypeScript sources directly.

```sh
npm install
npm test
npm run typecheck
npm run data   # rebuild data/places.json from data/source (needs OCaml and unzip)
```

## Data

The files in `data/source` are from Poste Maroc, published on [data.gov.ma](https://data.gov.ma/data/api/3/action/package_search?q=codes+postaux) and labelled 2018. Codes may have changed since. See [docs/research/postal-code-data.md](docs/research/postal-code-data.md) for coverage.

## Licence

The code is under the [MIT licence](LICENSE).

The database in `data/` contains information from Poste Maroc's postal code datasets, made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `data/places.json` is a derived database under the same licence. See [data/LICENSE](data/LICENSE).
