import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("dashboard template", () => {
  const required = [
    "components/app-sidebar.tsx",
    "app/(dashboard)/layout.tsx",
    "app/(dashboard)/dashboard/page.tsx",
    "app/(dashboard)/settings/page.tsx",
    "app/(dashboard)/settings/_components/settings-form.tsx",
  ];
  it("has all files", () => {
    for (const f of required) expect(existsSync(join(base, f)), f).toBe(true);
  });
  it("dashboard layout redirects to /signin when no session", () => {
    const layout = readFileSync(
      join(base, "app/(dashboard)/layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("redirect");
    expect(layout).toContain('"/signin"');
  });
  it("dashboard page fetches through tRPC server caller", () => {
    const page = readFileSync(
      join(base, "app/(dashboard)/dashboard/page.tsx"),
      "utf8",
    );
    expect(page).toContain("serverClient.auth.me");
  });
  it("settings form uses react-hook-form with shared schemas", () => {
    const form = readFileSync(
      join(base, "app/(dashboard)/settings/_components/settings-form.tsx"),
      "utf8",
    );
    expect(form).toContain("updateProfileSchema");
    expect(form).toContain("changePasswordSchema");
    expect(form).toContain("useTransition");
    expect(form).toContain("Loader2");
    expect(form).toContain("updateProfile");
    expect(form).toContain("changePassword");
    expect(form).not.toContain("useState");
  });
});
