import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("tRPC template", () => {
  const required = [
    "server/trpc/trpc.ts",
    "server/trpc/context.ts",
    "server/trpc/server.ts",
    "server/trpc/routers/_app.ts",
    "lib/trpc/client.ts",
    "lib/trpc/provider.tsx",
    "app/api/trpc/[trpc]/route.ts",
  ];
  it("has all core files", () => {
    for (const f of required) expect(existsSync(join(base, f)), f).toBe(true);
  });
  it("exposes router and procedure helpers", () => {
    const trpc = readFileSync(join(base, "server/trpc/trpc.ts"), "utf8");
    for (const name of [
      "createTRPCRouter",
      "createCallerFactory",
      "publicProcedure",
      "protectedProcedure",
    ]) {
      expect(trpc).toContain(name);
    }
  });
  it("route handler uses fetchRequestHandler at /api/trpc", () => {
    const route = readFileSync(
      join(base, "app/api/trpc/[trpc]/route.ts"),
      "utf8",
    );
    expect(route).toContain("fetchRequestHandler");
    expect(route).toContain('endpoint: "/api/trpc"');
  });
});
