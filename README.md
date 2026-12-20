# @farryq/mcpsync

[![npm version](https://img.shields.io/npm/v/@farryq/mcpsync.svg)](https://www.npmjs.com/package/@farryq/mcpsync)
[![CI](https://github.com/farryq/mcpsync/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/mcpsync/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency cross-client MCP config converter & sync CLI. Keep **Claude Desktop, Cursor, VS Code (`.vscode/mcp.json`), Windsurf, and Cline** in sync from a single `mcp.json`.

## Quick Start

```bash
# Preview cross-client output with built-in demo config
npx @farryq/mcpsync --demo --targets cursor,vscode

# Sync Cursor & VS Code configs from mcp.json
npx @farryq/mcpsync --source mcp.json --targets cursor,vscode

# CI drift & hygiene check (exits 1 if out of sync, missing, or unpinned npx/secret warnings)
npx @farryq/mcpsync --source mcp.json --targets cursor,vscode --exclude local-dev --check --fail-on-warn
npx @farryq/mcpsync --demo --format json
```

## GitHub Actions

```yaml
- uses: farryq/mcpsync@v0.1.0
  with:
    source: mcp.json
    targets: cursor,vscode
```

## Related Tools

- [`@farryq/mcpdiff`](https://github.com/farryq/mcpdiff) — MCP tools/list snapshot diff & rug-pull detector
- [`@farryq/toolmock`](https://github.com/farryq/toolmock) — Local mock MCP stdio server runner
- [`@farryq/toolbudget`](https://github.com/farryq/toolbudget) — MCP tool-count & schema token budget gate

## License

MIT © farryq
