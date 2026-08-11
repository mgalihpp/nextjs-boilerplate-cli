import { describe, expect, it } from "vitest";
import { isTextFile, renderTemplate } from "../../src/render";

describe("renderTemplate", () => {
  it("replaces known tokens", () => {
    expect(
      renderTemplate("name={{projectName}}", { projectName: "my-app" }),
    ).toBe("name=my-app");
  });
  it("tolerates whitespace inside token braces", () => {
    expect(renderTemplate("{{ projectName }}", { projectName: "my-app" })).toBe(
      "my-app",
    );
  });
  it("leaves unknown tokens untouched", () => {
    expect(renderTemplate("{{nope}}", { projectName: "x" })).toBe("{{nope}}");
  });
  it("does not replace shell-style braces", () => {
    expect(renderTemplate(`\${VAR}`, {})).toBe(`\${VAR}`);
  });
});

describe("isTextFile", () => {
  it("recognizes text extensions", () => {
    for (const f of [
      "app/layout.tsx",
      "package.json",
      "schema.prisma",
      ".env.example",
      "next.config.ts",
      "postcss.config.mjs",
    ]) {
      expect(isTextFile(f)).toBe(true);
    }
  });
  it("recognizes extensionless files that must be rendered", () => {
    expect(isTextFile(".gitignore")).toBe(true);
    expect(isTextFile(".husky/pre-commit")).toBe(true);
    expect(isTextFile("pre-commit")).toBe(true);
  });
  it("rejects binaries", () => {
    expect(isTextFile("public/favicon.png")).toBe(false);
    expect(isTextFile("public/og.png")).toBe(false);
  });
});
