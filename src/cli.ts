import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  CLIENT_SPECS,
  createDemoConfig,
  extractServers,
  lintServers,
  renderClientConfig,
  stableEqual,
  type ClientName,
} from "./sync.js";

const VERSION = "0.1.0";
const ALL_CLIENTS: ClientName[] = ["claude", "cursor", "vscode", "windsurf", "cline"];

function printHelp(): void {
  console.log(`mcpsync v${VERSION} — Cross-client MCP config converter & sync CLI

Usage:
  mcpsync [--source mcp.json] [--targets cursor,vscode] [options]
  mcpsync --demo [--targets cursor,vscode]

Options:
  --source <file>    Canonical MCP config path (default: mcp.json)
  --targets <list>   Comma-separated clients: claude,cursor,vscode,windsurf,cline (default: cursor,vscode)
  --dry-run          Print planned changes without writing files
  --check            Exit 1 if any target config is missing or out of sync (CI drift gate)
  --demo             Preview conversion using built-in sample config
  -h, --help         Show help
  -v, --version      Show version
`);
}

function main(): void {
  const args = process.argv.slice(2);
  let source = "mcp.json";
  let targets: ClientName[] = ["cursor", "vscode"];
  let dryRun = false;
  let check = false;
  let demo = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-h" || a === "--help") {
      printHelp();
      return;
    }
    if (a === "-v" || a === "--version") {
      console.log(VERSION);
      return;
    }
    if (a === "--dry-run") {
      dryRun = true;
      continue;
    }
    if (a === "--check") {
      check = true;
      continue;
    }
    if (a === "--demo") {
      demo = true;
      continue;
    }
    if (a === "--source") {
      source = args[++i] ?? source;
      continue;
    }
    if (a === "--targets") {
      const list = (args[++i] ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      const invalid = list.filter((t) => !ALL_CLIENTS.includes(t as ClientName));
      if (invalid.length > 0 || list.length === 0) {
        console.error(`Error: invalid --targets (${invalid.join(", ")}). Valid: ${ALL_CLIENTS.join(", ")}.`);
        process.exit(2);
      }
      targets = list as ClientName[];
      continue;
    }
    console.error(`Error: unknown option "${a}". Use --help for usage.`);
    process.exit(2);
  }

  let servers;
  if (demo) {
    servers = createDemoConfig().mcpServers;
  } else {
    try {
      servers = extractServers(JSON.parse(readFileSync(resolve(source), "utf8")));
    } catch (err) {
      console.error(`Error reading "${source}": ${(err as Error).message}`);
      process.exit(2);
    }
  }

  const warnings = lintServers(servers);
  for (const w of warnings) {
    console.log(`[WARN] ${w.code} (${w.server}): ${w.message}`);
  }

  if (demo) {
    for (const client of targets) {
      const spec = CLIENT_SPECS[client];
      const rendered = renderClientConfig(servers, client);
      console.log(`\n--- ${client} (${spec.defaultPath}) ---`);
      console.log(JSON.stringify(rendered, null, 2));
    }
    return;
  }

  let drifted = 0;
  for (const client of targets) {
    const spec = CLIENT_SPECS[client];
    const dest = resolve(spec.defaultPath);
    let existing: Record<string, unknown> | undefined;
    if (existsSync(dest)) {
      try {
        existing = JSON.parse(readFileSync(dest, "utf8")) as Record<string, unknown>;
      } catch {
        existing = undefined;
      }
    }
    const desired = renderClientConfig(servers, client, existing);
    const inSync = existing !== undefined && stableEqual(existing, desired);

    if (inSync) {
      console.log(`[OK]     ${spec.defaultPath} (in sync)`);
      continue;
    }

    drifted++;
    if (check) {
      console.log(`[DRIFT]  ${spec.defaultPath} (${existing ? "out of sync" : "missing"})`);
      continue;
    }
    if (dryRun) {
      console.log(`[PLAN]   ${spec.defaultPath} (${existing ? "update" : "create"})`);
      continue;
    }

    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, JSON.stringify(desired, null, 2) + "\n", "utf8");
    console.log(`[SYNCED] ${spec.defaultPath}`);
  }

  if (check && drifted > 0) {
    process.exit(1);
  }
}

main();
