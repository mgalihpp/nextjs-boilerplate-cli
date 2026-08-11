import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("marketing + auth pages", () => {
  const required = [
    "app/(marketing)/layout.tsx",
    "app/(marketing)/page.tsx",
    "app/(auth)/layout.tsx",
    "app/(auth)/signin/page.tsx",
    "app/(auth)/signin/_components/sign-in-form.tsx",
    "app/(auth)/signup/page.tsx",
    "app/(auth)/signup/_components/sign-up-form.tsx",
    "components/brand-logo.tsx",
    "components/theme-provider.tsx",
  ];
  it("has all files", () => {
    for (const f of required) expect(existsSync(join(base, f)), f).toBe(true);
  });
  it("sign-in form calls authClient.signIn.email", () => {
    const form = readFileSync(
      join(base, "app/(auth)/signin/_components/sign-in-form.tsx"),
      "utf8",
    );
    expect(form).toContain("authClient.signIn.email");
  });
  it("landing page uses the project name token", () => {
    const page = readFileSync(join(base, "app/(marketing)/page.tsx"), "utf8");
    expect(page).toMatch(/\{\{\s*projectName\s*\}\}/);
  });
});
