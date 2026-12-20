import { describe, expect, it } from "vitest";
import { createDemoConfig, filterServers } from "../src/index.js";

describe("mcpsync v0.2.0", () => {
  it("excludes specified servers via filterServers", () => {
    const filtered = filterServers(createDemoConfig().mcpServers, ["filesystem"]);
    expect(Object.keys(filtered)).toEqual(["github"]);
  });
});
