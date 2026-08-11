import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("auth template", () => {
  const required = [
    "features/auth/lib/auth.ts",
    "features/auth/lib/auth-client.ts",
    "features/auth/lib/auth-routes.ts",
    "features/auth/server/auth-router.ts",
    "features/auth/components/sign-out-button.tsx",
    "features/auth/components/user-nav.tsx",
    "app/api/auth/[...all]/route.ts",
  ];
  it("has all auth files", () => {
    for (const f of required) expect(existsSync(join(base, f)), f).toBe(true);
  });
  it("auth.ts uses prismaAdapter with the db token", () => {
    const auth = readFileSync(join(base, "features/auth/lib/auth.ts"), "utf8");
    expect(auth).toContain("prismaAdapter");
    expect(auth).toContain("{{dbProvider}}");
    expect(auth).toContain("emailAndPassword");
  });
  it("route handler uses toNextJsHandler", () => {
    const route = readFileSync(
      join(base, "app/api/auth/[...all]/route.ts"),
      "utf8",
    );
    expect(route).toContain("toNextJsHandler");
  });
  it("auth router has me/updateProfile/changePassword", () => {
    const router = readFileSync(
      join(base, "features/auth/server/auth-router.ts"),
      "utf8",
    );
    expect(router).toContain("me");
    expect(router).toContain("updateProfile");
    expect(router).toContain("changePassword");
  });
  it("auth lib has shared zod schemas", () => {
    const schemas = readFileSync(
      join(base, "features/auth/lib/schemas.ts"),
      "utf8",
    );
    expect(schemas).toContain("signInSchema");
    expect(schemas).toContain("signUpSchema");
    expect(schemas).toContain("updateProfileSchema");
    expect(schemas).toContain("changePasswordSchema");
  });
  it("auth router imports schemas instead of inline zod", () => {
    const router = readFileSync(
      join(base, "features/auth/server/auth-router.ts"),
      "utf8",
    );
    expect(router).toContain('../lib/schemas"');
    expect(router).not.toContain("z.object");
  });
  it("sign-in form uses react-hook-form and zod resolver", () => {
    const form = readFileSync(
      join(base, "app/(auth)/signin/_components/sign-in-form.tsx"),
      "utf8",
    );
    expect(form).toContain("react-hook-form");
    expect(form).toContain("zodResolver");
    expect(form).toContain("useTransition");
    expect(form).toContain("Loader2");
    expect(form).toContain("FormField");
    expect(form).not.toContain("useState");
  });
  it("sign-up form uses react-hook-form and zod resolver", () => {
    const form = readFileSync(
      join(base, "app/(auth)/signup/_components/sign-up-form.tsx"),
      "utf8",
    );
    expect(form).toContain("zodResolver");
    expect(form).toContain("useTransition");
    expect(form).toContain("Loader2");
    expect(form).toContain("FormField");
    expect(form).not.toContain("useState");
  });
});
