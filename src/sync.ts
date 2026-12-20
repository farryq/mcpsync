export type ClientName = "claude" | "cursor" | "vscode" | "windsurf" | "cline";

export interface McpServerEntry {
  command?: string;
  args?: string[];
  url?: string;
  type?: string;
  env?: Record<string, string>;
  headers?: Record<string, string>;
  [key: string]: unknown;
}

export type ServerMap = Record<string, McpServerEntry>;

export interface ClientSpec {
  name: ClientName;
  defaultPath: string;
  rootKey: "mcpServers" | "servers";
}

export const CLIENT_SPECS: Record<ClientName, ClientSpec> = {
  claude: { name: "claude", defaultPath: "claude_desktop_config.json", rootKey: "mcpServers" },
  cursor: { name: "cursor", defaultPath: ".cursor/mcp.json", rootKey: "mcpServers" },
  vscode: { name: "vscode", defaultPath: ".vscode/mcp.json", rootKey: "servers" },
  windsurf: { name: "windsurf", defaultPath: ".windsurf/mcp_config.json", rootKey: "mcpServers" },
  cline: { name: "cline", defaultPath: ".cline/cline_mcp_settings.json", rootKey: "mcpServers" },
};

export interface Warning {
  server: string;
  code: string;
  message: string;
}

export function extractServers(payload: unknown): ServerMap {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("MCP config root must be a JSON object.");
  }
  const obj = payload as Record<string, unknown>;
  if (obj.mcpServers && typeof obj.mcpServers === "object" && !Array.isArray(obj.mcpServers)) {
    return obj.mcpServers as ServerMap;
  }
  if (obj.servers && typeof obj.servers === "object" && !Array.isArray(obj.servers)) {
    return obj.servers as ServerMap;
  }
  throw new Error('Expected "mcpServers" or "servers" object in MCP config.');
}

const SECRET_VALUE_RE = /^(sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{16,})/;

export function lintServers(servers: ServerMap): Warning[] {
  const warnings: Warning[] = [];
  for (const [name, cfg] of Object.entries(servers)) {
    if (cfg.command === "npx" && Array.isArray(cfg.args)) {
      const pkg = cfg.args.find((a) => !a.startsWith("-"));
      if (pkg && !pkg.includes("@", 1) && !pkg.endsWith("@latest")) {
        warnings.push({
          server: name,
          code: "MCPS-UNPINNED-NPX",
          message: `npx package "${pkg}" is unpinned; pin a version (e.g. ${pkg}@1.2.3) for reproducibility.`,
        });
      } else if (pkg && pkg.endsWith("@latest")) {
        warnings.push({
          server: name,
          code: "MCPS-UNPINNED-NPX",
          message: `npx package "${pkg}" uses @latest; pin a specific version.`,
        });
      }
    }
    if (cfg.env && typeof cfg.env === "object") {
      for (const [k, v] of Object.entries(cfg.env)) {
        if (typeof v === "string" && SECRET_VALUE_RE.test(v)) {
          warnings.push({
            server: name,
            code: "MCPS-PLAINTEXT-SECRET",
            message: `env.${k} looks like a hardcoded API token; use an environment reference instead.`,
          });
        }
      }
    }
  }
  return warnings;
}

export function renderClientConfig(
  servers: ServerMap,
  client: ClientName,
  existing?: Record<string, unknown>
): Record<string, unknown> {
  const spec = CLIENT_SPECS[client];
  const base = existing && typeof existing === "object" && !Array.isArray(existing) ? { ...existing } : {};

  if (client === "vscode") {
    const converted: ServerMap = {};
    for (const [k, v] of Object.entries(servers)) {
      const entry = { ...v };
      if (!entry.type) {
        entry.type = entry.url ? "http" : "stdio";
      }
      converted[k] = entry;
    }
    base[spec.rootKey] = converted;
  } else {
    base[spec.rootKey] = servers;
  }

  return base;
}

export function filterServers(servers: ServerMap, exclude: string[]): ServerMap {
  if (exclude.length === 0) return servers;
  const skip = new Set(exclude.map((s) => s.trim()).filter(Boolean));
  const out: ServerMap = {};
  for (const [k, v] of Object.entries(servers)) {
    if (!skip.has(k)) out[k] = v;
  }
  return out;
}

export function stableEqual(a: unknown, b: unknown): boolean {
  return stableSerialize(a) === stableSerialize(b);
}

function stableSerialize(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stableSerialize).join(",")}]`;
  const rec = v as Record<string, unknown>;
  return `{${Object.keys(rec)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableSerialize(rec[k])}`)
    .join(",")}}`;
}

export function createDemoConfig(): { mcpServers: ServerMap } {
  return {
    mcpServers: {
      filesystem: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-filesystem", "."],
      },
      github: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github@0.6.2"],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: "${GITHUB_TOKEN}",
        },
      },
    },
  };
}
