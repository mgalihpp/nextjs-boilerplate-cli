import { existsSync } from "node:fs";
import { join } from "node:path";
import type { PackageManager } from "./options";

export function detectPackageManager(cwd = process.cwd()): PackageManager {
  if (existsSync(join(cwd, "bun.lock")) || existsSync(join(cwd, "bun.lockb")))
    return "bun";
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  return "npm";
}

export function getInstallCommand(pm: PackageManager): {
  install: string;
  run: string;
} {
  switch (pm) {
    case "bun":
      return { install: "bun install", run: "bun run" };
    case "pnpm":
      return { install: "pnpm install", run: "pnpm run" };
    default:
      return { install: "npm install", run: "npm run" };
  }
}
