## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Which skill when

- Changing the MCP tools or place search (`src/`) → `tdd`, then `typescript`
- Changing the data conversion (`scripts/build_data.ml`) → `ocaml`, then run `npm run data` and `npm test`
- Refactoring scan after a plan → `clean-code`
- Before committing → `review`, then `git-hero`
- Before `npm publish` → `review`, then run `trivy fs .`
- Adding or changing CI → `testing`
