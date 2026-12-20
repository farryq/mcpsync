import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  CLIENT_SPECS,
  createDemoConfig,
  extractServers,
  filterServers,
  lintServers,
  renderClientConfig,
  stableEqual,
  type ClientName,
} from "./sync.js";

const VERSION = "0.2.0";
const ALL_CLIENTS: ClientName[] = ["claude", "cursor", "vscode", "windsurf", "cline"];

function printHelp(): void {
  console.log(`mcpsync v${VERSION} — Cross-client MCP config converter & sync CLI

Usage:
  mcpsync [--source mcp.json] [--targets cursor,vscode] [options]
  mcpsync --demo [--targets cursor,vscode]

Options:
  --source <file>    Canonical MCP config path (default: mcp.json)
  --targets <list>   Comma-separated clients: claude,cursor,vscode,windsurf,cline (default: cursor,vscode)
  --exclude <list>   Comma-separated server names to exclude from sync
  --dry-run          Print planned changes without writing files
  --check            Exit 1 if any target config is missing or out of sync (CI drift gate)
  --fail-on-warn     Exit 1 if unpinned npx or plaintext secret warnings are found
  --format <fmt>     Output format: text | json (default: text)
  --demo             Preview conversion using built-in sample config
  -h, --help         Show help
  -v, --version      Show version
`);
}

function main(): void {
  const args = process.argv.slice(2);
  let source = "mcp.json";
  let targets: ClientName[] = ["cursor", "vscode"];
  let exclude: string[] = [];
  let dryRun = false;
  let check = false;
  let failOnWarn = false;
  let format: "text" | "json" = "text";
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
    if (a === "--fail-on-warn") {
      failOnWarn = true;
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
    if (a === "--exclude") {
      exclude = (args[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      continue;
    }
    if (a === "--format") {
      const next = args[++i];
      if (next !== "text" && next !== "json") {
        console.error(`Error: invalid --format "${next}". Use text or json.`);
        process.exit(2);
      }
      format = next;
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
    servers = filterServers(createDemoConfig().mcpServers, exclude);
  } else {
    try {
      servers = filterServers(extractServers(JSON.parse(readFileSync(resolve(source), "utf8"))), exclude);
    } catch (err) {
      console.error(`Error reading "${source}": ${(err as Error).message}`);
      process.exit(2);
    }
  }

  const warnings = lintServers(servers);
  if (format === "text") {
    for (const w of warnings) {
      console.log(`[WARN] ${w.code} (${w.server}): ${w.message}`);
    }
  }

  if (demo) {
    if (format === "json") {
      const outputs = Object.fromEntries(targets.map((c) => [c, renderClientConfig(servers, c)]));
      console.log(JSON.stringify({ warnings, targets: outputs }, null, 2));
    } else {
      for (const client of targets) {
        const spec = CLIENT_SPECS[client];
        const rendered = renderClientConfig(servers, client);
        console.log(`\n--- ${client} (${spec.defaultPath}) ---`);
        console.log(JSON.stringify(rendered, null, 2));
      }
    }
    if (failOnWarn && warnings.length > 0) process.exit(1);
    return;
  }

  let drifted = 0;
  const results: Array<{ client: ClientName; path: string; status: string }> = [];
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
      results.push({ client, path: spec.defaultPath, status: "in_sync" });
      if (format === "text") console.log(`[OK]     ${spec.defaultPath} (in sync)`);
      continue;
    }

    drifted++;
    if (check) {
      results.push({ client, path: spec.defaultPath, status: existing ? "out_of_sync" : "missing" });
      if (format === "text") console.log(`[DRIFT]  ${spec.defaultPath} (${existing ? "out of sync" : "missing"})`);
      continue;
    }
    if (dryRun) {
      results.push({ client, path: spec.defaultPath, status: existing ? "plan_update" : "plan_create" });
      if (format === "text") console.log(`[PLAN]   ${spec.defaultPath} (${existing ? "update" : "create"})`);
      continue;
    }

    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, JSON.stringify(desired, null, 2) + "\n", "utf8");
    results.push({ client, path: spec.defaultPath, status: "synced" });
    if (format === "text") console.log(`[SYNCED] ${spec.defaultPath}`);
  }

  if (format === "json") {
    console.log(JSON.stringify({ warnings, drifted, results }, null, 2));
  }

  if ((check && drifted > 0) || (failOnWarn && warnings.length > 0)) {
    process.exit(1);
  }
}

main();
