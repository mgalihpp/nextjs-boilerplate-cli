import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("agent rules files", () => {
  it("AGENTS.md and CLAUDE.md exist", () => {
    expect(existsSync(join(base, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(base, "CLAUDE.md"))).toBe(true);
  });
  it("AGENTS.md covers stack, structure, and Next.js rules", () => {
    const agents = readFileSync(join(base, "AGENTS.md"), "utf8");
    expect(agents).toContain("Next.js 16");
    expect(agents).toContain("shadcn");
    expect(agents).toContain("better-auth");
    expect(agents).toContain("tRPC");
    expect(agents).toContain("use client");
    expect(agents).toContain("biome");
    expect(agents).toContain("{{projectName}}");
  });
  it("CLAUDE.md references AGENTS.md", () => {
    const claude = readFileSync(join(base, "CLAUDE.md"), "utf8");
    expect(claude).toBe("@AGENTS.md\n");
  });
});
