import { describe, expect, it } from "vitest";
import { version } from "../../package.json";

describe("package", () => {
  it("exposes a version", () => {
    expect(version).toBeTruthy();
  });
});
