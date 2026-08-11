import { describe, expect, it, vi } from "vitest";
import { runPrompts } from "../../src/cli";

vi.mock("@clack/prompts", () => {
  const text = vi.fn(async (o) => o.initialValue ?? "demo");
  const select = vi.fn(async (o) => o.options[0].value);
  const multiselect = vi.fn(async (o) =>
    o.options.map((x: { value: string }) => x.value),
  );
  return {
    text,
    select,
    multiselect,
    isCancel: (v: unknown) => v === "__cancel__",
    cancel: vi.fn(),
  };
});

describe("runPrompts", () => {
  it("returns values for requested missing fields", async () => {
    const result = await runPrompts(["projectName", "db", "providers", "pm"]);
    expect(result.projectName).toBeTruthy();
    expect(result.db).toBeTruthy();
    expect(result.providers).toBeTruthy();
    expect(result.pm).toBeTruthy();
  });
  it("returns only the requested subset", async () => {
    const result = await runPrompts(["pm"]);
    expect(result.projectName).toBeUndefined();
    expect(result.pm).toBeTruthy();
  });
});
