import { describe, expect, it } from "vitest";
import { parseArgs, resolveOptions } from "../../src/options";

describe("parseArgs", () => {
  it("parses positional project name and flags", () => {
    expect(
      parseArgs([
        "my-app",
        "--db",
        "mysql",
        "--providers",
        "email,google",
        "--pm",
        "bun",
      ]),
    ).toMatchObject({
      projectName: "my-app",
      db: "mysql",
      providers: "email,google",
      pm: "bun",
    });
  });
  it("parses --key=value forms", () => {
    expect(
      parseArgs([
        "my-app",
        "--db=sqlite",
        "--providers=email",
        "--no-install",
        "--force",
      ]),
    ).toMatchObject({
      projectName: "my-app",
      db: "sqlite",
      providers: "email",
      noInstall: true,
      force: true,
    });
  });
  it("throws on unknown flags", () => {
    expect(() => parseArgs(["--nope"])).toThrow(/Unknown option/);
  });
});

describe("resolveOptions", () => {
  it("fills defaults with --yes and requires projectName", () => {
    expect(() => resolveOptions({ yes: true })).toThrow();
    const { options } = resolveOptions({ yes: true, projectName: "demo" });
    expect(options).toMatchObject({
      db: "postgresql",
      install: true,
      force: false,
    });
    expect(options.providers).toContain("email");
  });
  it("always includes email and preserves explicit providers", () => {
    const { options } = resolveOptions({
      projectName: "demo",
      providers: "github",
      yes: true,
    });
    expect(options.providers).toEqual(["email", "github"]);
  });
  it("reports missing fields when not --yes", () => {
    const { missing } = resolveOptions({ projectName: "demo" });
    expect(missing).toContain("db");
  });
  it("rejects invalid db and providers", () => {
    expect(() =>
      resolveOptions({ projectName: "demo", db: "oracle", yes: true }),
    ).toThrow();
    expect(() =>
      resolveOptions({ projectName: "demo", providers: "phone", yes: true }),
    ).toThrow();
  });
});
