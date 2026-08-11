import { describe, expect, it } from "vitest";
import { dbVariants, sharedDependencies } from "../../src/template-manifest";

describe("dbVariants", () => {
  it("covers every database provider", () => {
    expect(Object.keys(dbVariants).sort()).toEqual([
      "mongodb",
      "mysql",
      "postgresql",
      "sqlite",
    ]);
  });
  it("uses prisma 6 for mongodb and prisma 7 for SQL", () => {
    expect(dbVariants.mongodb.prismaVersion).toMatch(/^\^6/);
    for (const db of ["postgresql", "mysql", "sqlite"] as const) {
      expect(dbVariants[db].prismaVersion).toMatch(/^\^7/);
    }
  });
  it("mongodb has no SQL adapter deps and no prisma.config.ts", () => {
    expect(dbVariants.mongodb.dependencies).toEqual({});
    expect(dbVariants.mongodb.files).not.toContain("prisma.config.ts");
  });
  it("every SQL variant overlays schema, env, db.ts, and config", () => {
    for (const db of ["postgresql", "mysql", "sqlite"] as const) {
      const files = dbVariants[db].files;
      expect(files).toContain("prisma/schema.prisma");
      expect(files).toContain(".env.example");
      expect(files).toContain("lib/db.ts");
      expect(files).toContain("prisma.config.ts");
    }
  });
});

describe("sharedDependencies", () => {
  it("includes the core stack", () => {
    expect(sharedDependencies).toMatchObject({
      next: expect.stringMatching(/^\^16/),
      "better-auth": expect.stringMatching(/^\^1\.6/),
      "@trpc/server": expect.stringMatching(/^\^11/),
    });
  });
  it("includes react-hook-form and @hookform/resolvers", () => {
    expect(sharedDependencies).toMatchObject({
      "react-hook-form": expect.stringMatching(/^\^7/),
      "@hookform/resolvers": expect.stringMatching(/^\^5/),
    });
  });
});
