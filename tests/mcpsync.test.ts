import { describe, expect, it } from "vitest";
import { createDemoConfig, extractServers, lintServers, renderClientConfig, stableEqual } from "../src/index.js";

describe("mcpsync", () => {
  it("converts mcpServers to VS Code servers format with stdio/http type", () => {
    const servers = extractServers(createDemoConfig());
    const vscode = renderClientConfig(servers, "vscode") as { servers: Record<string, { type?: string }> };
    expect(vscode.servers.filesystem.type).toBe("stdio");
    expect(vscode.servers.github.type).toBe("stdio");

    const cursor = renderClientConfig(servers, "cursor", { keepMe: true }) as Record<string, unknown>;
    expect(cursor.keepMe).toBe(true);
    expect(stableEqual(renderClientConfig(servers, "cursor", cursor), cursor)).toBe(true);
  });

  it("warns on unpinned npx packages and hardcoded secrets", () => {
    const warnings = lintServers({
      fs: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem"] },
      api: { command: "node", env: { KEY: "sk-1234567890abcdef" } },
    });
    expect(warnings.some((w) => w.code === "MCPS-UNPINNED-NPX")).toBe(true);
    expect(warnings.some((w) => w.code === "MCPS-PLAINTEXT-SECRET")).toBe(true);
  });
});
