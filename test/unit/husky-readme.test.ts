import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("husky, seed, readme", () => {
  it("pre-commit runs biome check on staged files", () => {
    const hook = readFileSync(join(base, ".husky/pre-commit"), "utf8");
    expect(hook).toContain("biome check --staged");
  });
  it("seed script exists and uses a relative db import", () => {
    const seed = readFileSync(join(base, "scripts/seed.ts"), "utf8");
    expect(seed).toContain("../lib/db");
  });
  it("README covers env setup and commands", () => {
    const readme = readFileSync(join(base, "README.md"), "utf8");
    expect(readme).toContain(".env.example");
    expect(readme).toContain("db:push");
    expect(readme).toContain("BETTER_AUTH_SECRET");
    expect(readme).toContain("{{projectName}}");
  });
});
