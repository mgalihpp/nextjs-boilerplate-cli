import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("base template config", () => {
  it("has required root config files", () => {
    for (const f of [
      "next.config.ts",
      "tsconfig.json",
      "postcss.config.mjs",
      "components.json",
      "biome.json",
      ".gitignore",
      "next-env.d.ts",
    ]) {
      expect(existsSync(join(base, f)), f).toBe(true);
    }
  });
  it("maps @/* to root in tsconfig", () => {
    const tsconfig = JSON.parse(
      readFileSync(join(base, "tsconfig.json"), "utf8"),
    );
    expect(tsconfig.compilerOptions.paths["@/*"]).toEqual(["./*"]);
  });
  it("package.json uses the project name token and empty dep maps", () => {
    const pkg = JSON.parse(readFileSync(join(base, "package.json"), "utf8"));
    expect(pkg.name).toBe("{{projectName}}");
    expect(pkg.dependencies).toEqual({});
    expect(pkg.devDependencies).toEqual({});
    expect(pkg.scripts.postinstall).toBe("prisma generate");
    expect(pkg.scripts.prepare).toBe("husky");
  });
  it("globals.css imports tailwindcss", () => {
    const css = readFileSync(join(base, "app/globals.css"), "utf8");
    expect(css).toContain('@import "tailwindcss"');
  });
});
