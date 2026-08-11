import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const ui = join(templatesRoot(), "base/components/ui");

describe("shadcn components", () => {
  it("includes the required ui primitives", () => {
    for (const name of [
      "button.tsx",
      "card.tsx",
      "input.tsx",
      "label.tsx",
      "avatar.tsx",
      "dropdown-menu.tsx",
      "separator.tsx",
      "skeleton.tsx",
      "sheet.tsx",
      "tooltip.tsx",
      "sidebar.tsx",
      "form.tsx",
    ]) {
      expect(existsSync(join(ui, name)), name).toBe(true);
    }
  });
});
