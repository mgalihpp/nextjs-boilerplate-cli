import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "starter-gen-e2e-"));
const cli = join(process.cwd(), "dist/index.js");
const app = join(cwd, "demo-app");

function run(cmd: string, cwdDir = cwd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { cwd: cwdDir, stdio: "inherit" });
}

try {
  console.log("Scaffolding sqlite app with bun...");
  run(`node ${cli} demo-app --db sqlite --providers email --pm bun`);

  const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  if (pkg.dependencies["@prisma/adapter-better-sqlite3"] === undefined) {
    throw new Error("missing sqlite adapter dep");
  }
  if (pkg.devDependencies["@prisma/client"].startsWith("^7") === false) {
    throw new Error("expected prisma 7 for sqlite");
  }

  run("bun install", app);
  run("bunx prisma generate", app);
  run("bunx tsc --noEmit", app);
  run("bunx biome check", app);

  console.log(
    "\nE2E passed: generated app installs, generates Prisma Client, typechecks, and lints.",
  );
} finally {
  if (process.env.KEEP_E2E) {
    console.log(`E2E output kept at: ${app}`);
  } else {
    rmSync(cwd, { recursive: true, force: true });
  }
}
