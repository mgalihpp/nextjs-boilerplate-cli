import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dbVariants, templatesRoot } from "../../src/template-manifest";

const variants = join(templatesRoot(), "variants");

describe("prisma variants", () => {
  it("every file in the manifest exists on disk", () => {
    for (const variant of Object.values(dbVariants)) {
      for (const rel of variant.files) {
        expect(
          existsSync(join(variants, variant.db, rel)),
          `${variant.db}/${rel}`,
        ).toBe(true);
      }
    }
  });
  it("SQL schemas use the prisma-client generator and no url", () => {
    for (const db of ["postgresql", "mysql", "sqlite"] as const) {
      const schema = readFileSync(
        join(variants, db, "prisma/schema.prisma"),
        "utf8",
      );
      expect(schema).toContain('provider = "prisma-client"');
      expect(schema).toContain('output   = "../generated/prisma"');
      expect(schema).not.toContain("url      = env");
    }
  });
  it("mongodb schema uses prisma-client-js, env url, and _id mapping", () => {
    const schema = readFileSync(
      join(variants, "mongodb", "prisma/schema.prisma"),
      "utf8",
    );
    expect(schema).toContain('provider = "prisma-client-js"');
    expect(schema).toContain('url      = env("DATABASE_URL")');
    expect(schema).toContain('@map("_id")');
  });
  it("every schema has the Better Auth models", () => {
    for (const db of ["postgresql", "mysql", "sqlite", "mongodb"] as const) {
      const schema = readFileSync(
        join(variants, db, "prisma/schema.prisma"),
        "utf8",
      );
      for (const model of [
        "User",
        "Session",
        "Account",
        "Verification",
        "TwoFactor",
      ]) {
        expect(schema, `${db} ${model}`).toContain(`model ${model}`);
      }
    }
  });
  it("env.example has BETTER_AUTH_SECRET and DATABASE_URL", () => {
    for (const db of ["postgresql", "mysql", "sqlite", "mongodb"] as const) {
      const env = readFileSync(join(variants, db, ".env.example"), "utf8");
      expect(env).toContain("BETTER_AUTH_SECRET");
      expect(env).toContain("DATABASE_URL");
    }
  });
});
