# @farryq/mcpsync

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

## License

MIT © farryq
