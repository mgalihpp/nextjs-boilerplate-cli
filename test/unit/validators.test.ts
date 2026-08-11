import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  assertTargetAvailable,
  validateProjectName,
} from "../../src/validators";

describe("validateProjectName", () => {
  it("accepts valid lowercase names", () => {
    expect(validateProjectName("my-app")).toBe("my-app");
    expect(validateProjectName("app_2")).toBe("app_2");
  });
  it("rejects empty names", () => {
    expect(() => validateProjectName("")).toThrow();
  });
  it("rejects uppercase, spaces, leading dash, dotfiles", () => {
    expect(() => validateProjectName("My-App")).toThrow();
    expect(() => validateProjectName("my app")).toThrow();
    expect(() => validateProjectName("-app")).toThrow();
    expect(() => validateProjectName(".app")).toThrow();
  });
});

describe("assertTargetAvailable", () => {
  const dir = mkdtempSync(join(tmpdir(), "starter-gen-test-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  it("throws when target exists, is non-empty, and force is false", () => {
    const target = join(dir, "existing");
    mkdirSync(target);
    writeFileSync(join(target, "file.txt"), "x");
    expect(() => assertTargetAvailable(target, false)).toThrow(/--force/);
  });
  it("does not throw when force is true", () => {
    expect(() =>
      assertTargetAvailable(join(dir, "existing"), true),
    ).not.toThrow();
  });
  it("does not throw when target is empty or missing", () => {
    expect(() =>
      assertTargetAvailable(join(dir, "missing"), false),
    ).not.toThrow();
  });
});
