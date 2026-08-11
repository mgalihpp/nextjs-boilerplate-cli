import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectPackageManager, getInstallCommand } from "../../src/package-manager";

function makeDir(files: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "starter-gen-pm-"));
  for (const f of files) writeFileSync(join(dir, f), "");
  return dir;
}

describe("detectPackageManager", () => {
  it("detects bun, pnpm, npm by lockfile", () => {
    expect(detectPackageManager(makeDir(["bun.lock"]))).toBe("bun");
    expect(detectPackageManager(makeDir(["pnpm-lock.yaml"]))).toBe("pnpm");
    expect(detectPackageManager(makeDir(["package-lock.json"]))).toBe("npm");
  });
  it("falls back to npm", () => {
    expect(detectPackageManager(makeDir([]))).toBe("npm");
  });
});

describe("getInstallCommand", () => {
  it("returns commands per manager", () => {
    expect(getInstallCommand("bun").install).toBe("bun install");
    expect(getInstallCommand("pnpm").run).toBe("pnpm run");
    expect(getInstallCommand("npm").install).toBe("npm install");
  });
});
