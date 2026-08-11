import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scaffold } from "../../src/scaffold";

const tmp = mkdtempSync(join(tmpdir(), "starter-gen-scaffold-"));
const fixtures = join(process.cwd(), "test/fixtures/template");

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function read(target: string, rel: string) {
  return readFileSync(join(target, rel), "utf8");
}

describe("scaffold (postgresql)", () => {
  const target = join(tmp, "pg-app");
  beforeAll(async () => {
    await scaffold(
      {
        projectName: "pg-app",
        db: "postgresql",
        providers: ["email", "google"],
        pm: "bun",
        install: false,
        force: false,
      },
      tmp,
      fixtures,
    );
  });

  it("renders tokens in copied files", () => {
    expect(read(target, "README.md")).toContain("pg-app");
  });
  it("overlays the postgresql variant", () => {
    expect(read(target, "prisma/schema.prisma")).toContain(
      'provider = "postgresql"',
    );
    expect(read(target, "lib/db.ts")).toContain('"@prisma/adapter-pg"');
    expect(read(target, "prisma.config.ts")).toContain("defineConfig");
  });
  it("composes package.json with shared + variant deps", () => {
    const pkg = JSON.parse(read(target, "package.json"));
    expect(pkg.name).toBe("pg-app");
    expect(pkg.dependencies["better-auth"]).toBeDefined();
    expect(pkg.dependencies["@prisma/adapter-pg"]).toBeDefined();
    expect(pkg.devDependencies["@prisma/client"]).toMatch(/^\^7/);
    expect(pkg.devDependencies.husky).toBeDefined();
    expect(pkg.scripts.postinstall).toBe("prisma generate");
    expect(pkg.scripts.prepare).toBe("husky");
  });
  it("appends OAuth env placeholders", () => {
    const env = read(target, ".env.example");
    expect(env).toContain("BETTER_AUTH_SECRET");
    expect(env).toContain("DATABASE_URL");
    expect(env).toContain("GOOGLE_CLIENT_ID");
    expect(env).not.toContain("GITHUB_CLIENT_ID");
  });
  it("copies dotfiles", () => {
    expect(existsSync(join(target, ".env.example"))).toBe(true);
  });
});

describe("scaffold (mongodb)", () => {
  const target = join(tmp, "mongo-app");
  beforeAll(async () => {
    await scaffold(
      {
        projectName: "mongo-app",
        db: "mongodb",
        providers: ["email"],
        pm: "npm",
        install: false,
        force: false,
      },
      tmp,
      fixtures,
    );
  });
  it("uses prisma 6 schema style and no prisma.config.ts", () => {
    expect(read(target, "prisma/schema.prisma")).toContain(
      'provider = "mongodb"',
    );
    expect(read(target, "prisma/schema.prisma")).toContain('@map("_id")');
    expect(existsSync(join(target, "prisma.config.ts"))).toBe(false);
    expect(read(target, "lib/db.ts")).toContain('from "@prisma/client"');
    const pkg = JSON.parse(read(target, "package.json"));
    expect(pkg.devDependencies["@prisma/client"]).toMatch(/^\^6/);
  });
  it("only appends selected provider placeholders", () => {
    const env = read(target, ".env.example");
    expect(env).not.toContain("GOOGLE_CLIENT_ID");
    expect(env).not.toContain("GITHUB_CLIENT_ID");
  });
});

describe("scaffold errors", () => {
  it("rejects invalid names via validator", async () => {
    await expect(
      scaffold(
        {
          projectName: "Bad Name",
          db: "sqlite",
          providers: ["email"],
          pm: "npm",
          install: false,
          force: false,
        },
        tmp,
        fixtures,
      ),
    ).rejects.toThrow(/not a valid project name/);
  });
  it("refuses to overwrite non-empty dir without force", async () => {
    await expect(
      scaffold(
        {
          projectName: "pg-app",
          db: "sqlite",
          providers: ["email"],
          pm: "npm",
          install: false,
          force: false,
        },
        tmp,
        fixtures,
      ),
    ).rejects.toThrow(/--force/);
  });
  it("overwrites an existing non-empty dir when force is true", async () => {
    await scaffold(
      {
        projectName: "pg-app",
        db: "mongodb",
        providers: ["email"],
        pm: "npm",
        install: false,
        force: true,
      },
      tmp,
      fixtures,
    );
    expect(read(targetFor("pg-app"), "prisma/schema.prisma")).toContain(
      'provider = "mongodb"',
    );
  });
});

function targetFor(name: string) {
  return join(tmp, name);
}
