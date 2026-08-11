# starter-gen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `starter-gen`, a TypeScript CLI that scaffolds a complete Next.js (App Router) boilerplate with Better Auth, tRPC, Prisma (multi-database), Tailwind v4, Biome, and Husky, organized like the zyvo repo.

**Architecture:** The CLI package embeds a template tree under `templates/` (`base/` + per-database `variants/`). At generate time it copies the base, overlays the selected database variant, substitutes `{{token}}` placeholders, composes `package.json`, writes `.env.example`, inits git + husky, and optionally installs dependencies. The CLI is built with tsup and uses `@clack/prompts` + `picocolors` + `zod`.

**Tech Stack:** Node 20+, TypeScript, tsup, vitest, zod, @clack/prompts, picocolors. Generated app: Next.js 16, React 19, Better Auth v1.6, tRPC v11, @tanstack/react-query v5, Prisma 7 (SQL) / Prisma 6 (MongoDB), Tailwind CSS v4, shadcn/ui, Biome v2, Husky v9.

## Global Constraints

Copied verbatim from the spec (`docs/superpowers/specs/2026-08-11-starter-gen-design.md`). Every task implicitly includes these:

- MongoDB → `prisma@^6` + `@prisma/client@^6`; postgresql/mysql/sqlite → `prisma@^7` + `@prisma/client@^7`.
- Generated app: Next.js 16 App Router + Turbopack, React 19, Tailwind v4 (`@import "tailwindcss"` + `@theme inline`), tRPC v11, Better Auth v1.6.x, Zod, Biome v2, Husky v9.
- `@/*` path alias maps to project root; no `src/` folder.
- All DB access goes through the tRPC backend — no direct Prisma queries from components.
- Hybrid CLI: explicit flags win; missing options prompt interactively (TTY); non-interactive + missing → error.
- Package manager auto-detect (bun/npm/pnpm) with `--pm` override.
- Template mechanism: `templates/base/` + `templates/variants/<db>/` overlay.
- email/password auth is always enabled; Google/GitHub are optional.
- Generated code: no non-functional comments.
- Lockfiles are produced by the install step, never embedded in templates.
- CLI dist files ship with `files: ["dist", "templates"]`; template root resolved relative to `import.meta.url`.

---

## File Structure

**CLI package (repo root):**
- `package.json`, `tsconfig.json`, `tsup.config.ts`, `biome.json`, `.gitignore`, `vitest.config.ts`
- `src/index.ts` — entry, arg dispatch, help/version
- `src/cli.ts` — interactive prompts (`@clack/prompts`)
- `src/options.ts` — zod schema, `parseArgs`, `resolveOptions`
- `src/scaffold.ts` — copy → overlay → render → compose → git/husky → install → next steps
- `src/render.ts` — `renderTemplate`, `isTextFile`
- `src/package-manager.ts` — `detectPackageManager`, `getInstallCommand`
- `src/validators.ts` — `validateProjectName`, `assertTargetAvailable`
- `src/template-manifest.ts` — `dbVariants`, `sharedDependencies`, `sharedDevDependencies`, `authEnvEntries`, `templatesRoot`
- `test/unit/*.test.ts`, `test/integration/scaffold.test.ts`
- `test/fixtures/template/` — minimal template used by unit/integration tests

**Templates:**
- `templates/base/` — full Next.js app (configs, app/, components/, features/, server/, lib/, hooks/, prisma/ seed script, .husky/, scripts/, public/, README.md, .env.example, .gitignore)
- `templates/variants/{postgresql,mysql,sqlite,mongodb}/` — `prisma/schema.prisma`, `.env.example`, `lib/db.ts`, and (SQL only) `prisma.config.ts`

**Generated app `server/trpc/`:** `trpc.ts`, `context.ts`, `server.ts`, `routers/_app.ts`
**Generated app `lib/trpc/`:** `client.ts`, `provider.tsx`, plus `lib/db.ts`, `lib/utils.ts`
**Generated app `features/auth/`:** `lib/auth.ts`, `lib/auth-client.ts`, `lib/auth-routes.ts`, `server/auth-router.ts`, `components/sign-out-button.tsx`, `components/user-nav.tsx`

---

## Task 1: Initialize the CLI Package

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsup.config.ts`, `biome.json`, `.gitignore`, `vitest.config.ts`, `src/index.ts` (stub)
- Test: `test/unit/smoke.test.ts`

**Interfaces:**
- Produces: the runnable package skeleton. Later tasks add modules under `src/`.

- [ ] **Step 1: Write the failing test**

`test/unit/smoke.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { version } from "../../package.json";

describe("package", () => {
  it("exposes a version", () => {
    expect(version).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run`
Expected: FAIL — `../../package.json` resolves but `resolveJsonModule` is off; fix by adding `"resolveJsonModule": true` to tsconfig in Step 3 (test may pass immediately — that's fine, the point is the harness works).

- [ ] **Step 3: Create package files**

`package.json`:
```json
{
  "name": "starter-gen",
  "version": "0.1.0",
  "description": "CLI to scaffold a Next.js boilerplate with Better Auth, tRPC, Prisma, and Tailwind.",
  "type": "module",
  "bin": { "starter-gen": "dist/index.js" },
  "main": "dist/index.js",
  "files": ["dist", "templates"],
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "biome check .",
    "format": "biome format --write .",
    "fix": "biome check --write ."
  },
  "dependencies": {
    "@clack/prompts": "^0.9.0",
    "picocolors": "^1.1.0",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@biomejs/biome": "^2.0.0",
    "@types/node": "^24.0.0",
    "tsup": "^8.5.0",
    "typescript": "^5.8.0",
    "vitest": "^3.2.0"
  }
}
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["node"],
    "noEmit": true
  },
  "include": ["src", "test", "vitest.config.ts", "tsup.config.ts"]
}
```

`tsup.config.ts`:
```ts
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: false,
  sourcemap: false,
  clean: true,
  target: "node20",
  platform: "node",
  banner: { js: "#!/usr/bin/env node" },
});
```

`biome.json`:
```json
{
  "$schema": "https://biomejs.dev/schemas/2.0.0/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": { "ignoreUnknown": true, "ignore": ["dist", "node_modules", "templates"] },
  "formatter": { "enabled": true, "indentStyle": "space", "indentWidth": 2 },
  "linter": { "enabled": true, "rules": { "recommended": true } },
  "javascript": { "formatter": { "quoteStyle": "double", "semicolons": "always" } }
}
```

`.gitignore`:
```
node_modules/
dist/
*.log
.DS_Store
```

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
  },
});
```

`src/index.ts` (stub):
```ts
export function main() {
  console.log("starter-gen");
}
```

- [ ] **Step 4: Install deps, typecheck, run tests**

Run: `npm install`
Run: `npm run typecheck`
Run: `npm test`
Expected: typecheck passes, smoke test passes.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json tsup.config.ts biome.json .gitignore vitest.config.ts src/index.ts test/unit/smoke.test.ts
git commit -m "chore: scaffold starter-gen package"
```

---

## Task 2: Validators

**Files:**
- Create: `src/validators.ts`
- Test: `test/unit/validators.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `validateProjectName(name: string): string`, `assertTargetAvailable(targetDir: string, force: boolean): void`

- [ ] **Step 1: Write the failing test**

`test/unit/validators.test.ts`:
```ts
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertTargetAvailable, validateProjectName } from "../../src/validators";

describe("validateProjectName", () => {
  it("accepts valid lowercase names", () => {
    expect(validateProjectName("my-app")).toBe("my-app");
    expect(validateProjectName("app_2")).toBe("app_2");
  });
  it("rejects empty names", () => {
    expect(() => validateProjectName("")).toThrow();
  });
  it("rejects uppercase, spaces, leading dash, dotfiles", () => {
    expect(() => validateProjectName("My-App")).toThrow();
    expect(() => validateProjectName("my app")).toThrow();
    expect(() => validateProjectName("-app")).toThrow();
    expect(() => validateProjectName(".app")).toThrow();
  });
});

describe("assertTargetAvailable", () => {
  const dir = mkdtempSync(join(tmpdir(), "starter-gen-test-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  it("throws when target exists, is non-empty, and force is false", () => {
    const target = join(dir, "existing");
    mkdirSync(target);
    writeFileSync(join(target, "file.txt"), "x");
    expect(() => assertTargetAvailable(target, false)).toThrow(/--force/);
  });
  it("does not throw when force is true", () => {
    expect(() => assertTargetAvailable(join(dir, "existing"), true)).not.toThrow();
  });
  it("does not throw when target is empty or missing", () => {
    expect(() => assertTargetAvailable(join(dir, "missing"), false)).not.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/validators.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/validators.ts`:
```ts
import { existsSync, readdirSync } from "node:fs";

const PROJECT_NAME_PATTERN = /^[a-z0-9][a-z0-9-_]*$/;

export function validateProjectName(name: string): string {
  if (!name) {
    throw new Error("Project name is required.");
  }
  if (!PROJECT_NAME_PATTERN.test(name)) {
    throw new Error(
      `"${name}" is not a valid project name. Use lowercase letters, numbers, dashes, and underscores (must start with a letter or number).`,
    );
  }
  return name;
}

export function assertTargetAvailable(targetDir: string, force: boolean): void {
  if (existsSync(targetDir) && readdirSync(targetDir).length > 0 && !force) {
    throw new Error(
      `Target directory "${targetDir}" already exists and is not empty. Use --force to overwrite.`,
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/validators.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/validators.ts test/unit/validators.test.ts
git commit -m "feat: add project name and target validation"
```

---

## Task 3: Options (args parsing + resolution)

**Files:**
- Create: `src/options.ts`
- Test: `test/unit/options.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `DB_PROVIDERS`, `AUTH_PROVIDERS`, `PACKAGE_MANAGERS` const arrays and their union types `DbProvider`, `AuthProvider`, `PackageManager`
  - `interface GenerateOptions { projectName: string; db: DbProvider; providers: AuthProvider[]; pm?: PackageManager; install: boolean; force: boolean }`
  - `interface ParsedArgs { ... }` and `parseArgs(argv: string[]): ParsedArgs`
  - `interface Resolved { options: GenerateOptions; missing: ("projectName" | "db" | "providers" | "pm")[] }` and `resolveOptions(args: ParsedArgs): Resolved`

- [ ] **Step 1: Write the failing test**

`test/unit/options.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { parseArgs, resolveOptions } from "../../src/options";

describe("parseArgs", () => {
  it("parses positional project name and flags", () => {
    expect(
      parseArgs(["my-app", "--db", "mysql", "--providers", "email,google", "--pm", "bun"]),
    ).toMatchObject({ projectName: "my-app", db: "mysql", providers: "email,google", pm: "bun" });
  });
  it("parses --key=value forms", () => {
    expect(parseArgs(["my-app", "--db=sqlite", "--providers=email", "--no-install", "--force"])).toMatchObject({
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
    expect(options).toMatchObject({ db: "postgresql", install: true, force: false });
    expect(options.providers).toContain("email");
  });
  it("always includes email and preserves explicit providers", () => {
    const { options } = resolveOptions({ projectName: "demo", providers: "github", yes: true });
    expect(options.providers).toEqual(["email", "github"]);
  });
  it("reports missing fields when not --yes", () => {
    const { missing } = resolveOptions({ projectName: "demo" });
    expect(missing).toContain("db");
  });
  it("rejects invalid db and providers", () => {
    expect(() => resolveOptions({ projectName: "demo", db: "oracle", yes: true })).toThrow();
    expect(() => resolveOptions({ projectName: "demo", providers: "phone", yes: true })).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/options.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/options.ts`:
```ts
import { z } from "zod";

export const DB_PROVIDERS = ["postgresql", "mysql", "sqlite", "mongodb"] as const;
export type DbProvider = (typeof DB_PROVIDERS)[number];

export const AUTH_PROVIDERS = ["email", "google", "github"] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export const PACKAGE_MANAGERS = ["bun", "npm", "pnpm"] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const DEFAULT_DB: DbProvider = "postgresql";
export const DEFAULT_PROVIDERS: AuthProvider[] = ["email", "google"];

export interface GenerateOptions {
  projectName: string;
  db: DbProvider;
  providers: AuthProvider[];
  pm?: PackageManager;
  install: boolean;
  force: boolean;
}

export type MissingField = "projectName" | "db" | "providers" | "pm";

export interface ParsedArgs {
  projectName?: string;
  db?: string;
  providers?: string;
  pm?: string;
  install?: boolean;
  force?: boolean;
  yes?: boolean;
  help?: boolean;
  version?: boolean;
  noInstall?: boolean;
}

const generateOptionsSchema = z.object({
  projectName: z.string().min(1),
  db: z.enum(DB_PROVIDERS).default(DEFAULT_DB),
  providers: z.array(z.enum(AUTH_PROVIDERS)).default(DEFAULT_PROVIDERS),
  pm: z.enum(PACKAGE_MANAGERS).optional(),
  install: z.boolean().default(true),
  force: z.boolean().default(false),
});

export function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") out.help = true;
    else if (arg === "--version" || arg === "-v") out.version = true;
    else if (arg === "--force" || arg === "-f") out.force = true;
    else if (arg === "--yes" || arg === "-y") out.yes = true;
    else if (arg === "--no-install") out.noInstall = true;
    else if (arg.startsWith("--db=")) out.db = arg.slice("--db=".length);
    else if (arg === "--db") out.db = argv[++i];
    else if (arg.startsWith("--providers=")) out.providers = arg.slice("--providers=".length);
    else if (arg === "--providers") out.providers = argv[++i];
    else if (arg.startsWith("--pm=")) out.pm = arg.slice("--pm=".length);
    else if (arg === "--pm") out.pm = argv[++i];
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  if (positional.length > 1) {
    throw new Error(`Expected at most one project name, got: ${positional.join(", ")}`);
  }
  if (positional.length === 1) out.projectName = positional[0];
  return out;
}

export interface Resolved {
  options: GenerateOptions;
  missing: MissingField[];
}

export function resolveOptions(args: ParsedArgs): Resolved {
  const missing: MissingField[] = [];
  const projectName = args.projectName ?? "";
  const db = args.db as DbProvider | undefined;
  const providersRaw = args.providers ? args.providers.split(",").map((p) => p.trim()) : undefined;
  const pm = args.pm as PackageManager | undefined;

  if (!args.yes) {
    if (!projectName) missing.push("projectName");
    if (!db) missing.push("db");
    if (!providersRaw) missing.push("providers");
    if (!pm) missing.push("pm");
  } else if (!projectName) {
    throw new Error("Project name is required: starter-gen <project-name> [options]");
  }

  const providers = providersRaw ? Array.from(new Set(["email", ...providersRaw])) : DEFAULT_PROVIDERS;

  const options = generateOptionsSchema.parse({
    projectName,
    db,
    providers,
    pm,
    install: args.noInstall ? false : true,
    force: args.force ?? false,
  });

  return { options, missing };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/options.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/options.ts test/unit/options.test.ts
git commit -m "feat: add arg parsing and option resolution"
```

---

## Task 4: Package manager detection

**Files:**
- Create: `src/package-manager.ts`
- Test: `test/unit/package-manager.test.ts`

**Interfaces:**
- Consumes: `PackageManager` from `src/options.ts`.
- Produces: `detectPackageManager(cwd?: string): PackageManager`, `getInstallCommand(pm: PackageManager): { install: string; run: string }`

- [ ] **Step 1: Write the failing test**

`test/unit/package-manager.test.ts`:
```ts
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectPackageManager, getInstallCommand } from "../../src/package-manager";

function makeDir(files: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "starter-gen-pm-"));
  for (const f of files) writeFileSync(join(dir, f), "");
  return dir;
}

describe("detectPackageManager", () => {
  it("detects bun, pnpm, npm by lockfile", () => {
    expect(detectPackageManager(makeDir(["bun.lock"]))).toBe("bun");
    expect(detectPackageManager(makeDir(["pnpm-lock.yaml"]))).toBe("pnpm");
    expect(detectPackageManager(makeDir(["package-lock.json"]))).toBe("npm");
  });
  it("falls back to npm", () => {
    expect(detectPackageManager(makeDir([]))).toBe("npm");
  });
});

describe("getInstallCommand", () => {
  it("returns commands per manager", () => {
    expect(getInstallCommand("bun").install).toBe("bun install");
    expect(getInstallCommand("pnpm").run).toBe("pnpm run");
    expect(getInstallCommand("npm").install).toBe("npm install");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/package-manager.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/package-manager.ts`:
```ts
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { PackageManager } from "./options";

export function detectPackageManager(cwd = process.cwd()): PackageManager {
  if (existsSync(join(cwd, "bun.lock")) || existsSync(join(cwd, "bun.lockb"))) return "bun";
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  return "npm";
}

export function getInstallCommand(pm: PackageManager): { install: string; run: string } {
  switch (pm) {
    case "bun":
      return { install: "bun install", run: "bun run" };
    case "pnpm":
      return { install: "pnpm install", run: "pnpm run" };
    default:
      return { install: "npm install", run: "npm run" };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/package-manager.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/package-manager.ts test/unit/package-manager.test.ts
git commit -m "feat: add package manager detection"
```

---

## Task 5: Token renderer

**Files:**
- Create: `src/render.ts`
- Test: `test/unit/render.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `renderTemplate(content: string, tokens: Record<string, string>): string`, `isTextFile(filename: string): boolean`

- [ ] **Step 1: Write the failing test**

`test/unit/render.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { isTextFile, renderTemplate } from "../../src/render";

describe("renderTemplate", () => {
  it("replaces known tokens", () => {
    expect(renderTemplate("name={{projectName}}", { projectName: "my-app" })).toBe("name=my-app");
  });
  it("leaves unknown tokens untouched", () => {
    expect(renderTemplate("{{nope}}", { projectName: "x" })).toBe("{{nope}}");
  });
  it("does not replace shell-style braces", () => {
    expect(renderTemplate("${VAR}", {})).toBe("${VAR}");
  });
});

describe("isTextFile", () => {
  it("recognizes text extensions", () => {
    for (const f of ["app/layout.tsx", "package.json", "schema.prisma", ".env.example", "next.config.ts", "postcss.config.mjs"]) {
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/render.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/render.ts`:
```ts
const TOKEN_PATTERN = /\{\{(\w+)\}\}/g;

export function renderTemplate(content: string, tokens: Record<string, string>): string {
  return content.replace(TOKEN_PATTERN, (match, key: string) => tokens[key] ?? match);
}

const TEXT_EXTENSIONS = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "json",
  "prisma",
  "example",
  "env",
  "md",
  "mdx",
  "toml",
  "mjs",
  "cjs",
  "config",
  "css",
  "yml",
  "yaml",
  "txt",
  "tsx",
]);

export function isTextFile(filename: string): boolean {
  if (filename === ".gitignore" || filename === "pre-commit" || filename.endsWith("/pre-commit")) {
    return true;
  }
  const ext = filename.split(".").pop() ?? "";
  return TEXT_EXTENSIONS.has(ext);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/render.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render.ts test/unit/render.test.ts
git commit -m "feat: add token renderer"
```

---

## Task 6: Template manifest

**Files:**
- Create: `src/template-manifest.ts`
- Test: `test/unit/template-manifest.test.ts`

**Interfaces:**
- Consumes: `DbProvider`, `AuthProvider` from `src/options.ts`.
- Produces:
  - `interface DbVariant { db: DbProvider; prismaVersion: string; prismaClientVersion: string; dependencies: Record<string, string>; devDependencies: Record<string, string>; files: string[] }`
  - `dbVariants: Record<DbProvider, DbVariant>`
  - `sharedDependencies: Record<string, string>`, `sharedDevDependencies: Record<string, string>`
  - `authEnvEntries: Record<AuthProvider, string[]>`
  - `templatesRoot: string` (resolved from `import.meta.url`)
  - `baseDependencies(pm: PackageManager): string[]` — `["husky"]` is a devDependency; no pm-specific deps needed.

- [ ] **Step 1: Write the failing test**

`test/unit/template-manifest.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { dbVariants, sharedDependencies } from "../../src/template-manifest";

describe("dbVariants", () => {
  it("covers every database provider", () => {
    expect(Object.keys(dbVariants).sort()).toEqual(["mongodb", "mysql", "postgresql", "sqlite"]);
  });
  it("uses prisma 6 for mongodb and prisma 7 for SQL", () => {
    expect(dbVariants.mongodb.prismaVersion).toMatch(/^\^6/);
    for (const db of ["postgresql", "mysql", "sqlite"]) {
      expect(dbVariants[db].prismaVersion).toMatch(/^\^7/);
    }
  });
  it("mongodb has no SQL adapter deps and no prisma.config.ts", () => {
    expect(dbVariants.mongodb.dependencies).toEqual({});
    expect(dbVariants.mongodb.files).not.toContain("prisma.config.ts");
  });
  it("every SQL variant overlays schema, env, db.ts, and config", () => {
    for (const db of ["postgresql", "mysql", "sqlite"]) {
      const files = dbVariants[db].files;
      expect(files).toContain("prisma/schema.prisma");
      expect(files).toContain(".env.example");
      expect(files).toContain("lib/db.ts");
      expect(files).toContain("prisma.config.ts");
    }
  });
});

describe("sharedDependencies", () => {
  it("includes the core stack", () => {
    expect(sharedDependencies).toMatchObject({
      next: expect.stringMatching(/^\^16/),
      "better-auth": expect.stringMatching(/^\^1\.6/),
      "@trpc/server": expect.stringMatching(/^\^11/),
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/template-manifest.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/template-manifest.ts`:
```ts
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import type { AuthProvider, DbProvider } from "./options";

export interface DbVariant {
  db: DbProvider;
  prismaVersion: string;
  prismaClientVersion: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  files: string[];
}

export const dbVariants: Record<DbProvider, DbVariant> = {
  postgresql: {
    db: "postgresql",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-pg": "^7.6.0",
      pg: "^8.16.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: ["prisma/schema.prisma", ".env.example", "lib/db.ts", "prisma.config.ts"],
  },
  mysql: {
    db: "mysql",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-mariadb": "^7.6.0",
      mariadb: "^3.4.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: ["prisma/schema.prisma", ".env.example", "lib/db.ts", "prisma.config.ts"],
  },
  sqlite: {
    db: "sqlite",
    prismaVersion: "^7.6.0",
    prismaClientVersion: "^7.6.0",
    dependencies: {
      "@prisma/adapter-better-sqlite3": "^7.6.0",
      "better-sqlite3": "^12.0.0",
      dotenv: "^17.0.0",
    },
    devDependencies: { prisma: "^7.6.0", "@prisma/client": "^7.6.0" },
    files: ["prisma/schema.prisma", ".env.example", "lib/db.ts", "prisma.config.ts"],
  },
  mongodb: {
    db: "mongodb",
    prismaVersion: "^6.19.0",
    prismaClientVersion: "^6.19.0",
    dependencies: {},
    devDependencies: { prisma: "^6.19.0", "@prisma/client": "^6.19.0" },
    files: ["prisma/schema.prisma", ".env.example", "lib/db.ts"],
  },
};

export const sharedDependencies: Record<string, string> = {
  next: "^16.0.0",
  react: "^19.0.0",
  "react-dom": "^19.0.0",
  "better-auth": "^1.6.0",
  "@better-auth/prisma-adapter": "^1.6.0",
  "@trpc/server": "^11.0.0",
  "@trpc/client": "^11.0.0",
  "@trpc/react-query": "^11.0.0",
  "@tanstack/react-query": "^5.0.0",
  zod: "^3.25.0",
  "class-variance-authority": "^0.7.1",
  clsx: "^2.1.1",
  "tailwind-merge": "^3.0.0",
  "lucide-react": "^0.5.0",
  "next-themes": "^0.4.0",
  "tw-animate-css": "^1.2.0",
};

export const sharedDevDependencies: Record<string, string> = {
  typescript: "^5.8.0",
  "@types/node": "^24.0.0",
  "@types/react": "^19.0.0",
  "@types/react-dom": "^19.0.0",
  tailwindcss: "^4.0.0",
  "@tailwindcss/postcss": "^4.0.0",
  "@biomejs/biome": "^2.0.0",
  husky: "^9.1.0",
  tsx: "^4.19.0",
};

export const authEnvEntries: Record<AuthProvider, string[]> = {
  email: [],
  google: ['GOOGLE_CLIENT_ID=""', 'GOOGLE_CLIENT_SECRET=""'],
  github: ['GITHUB_CLIENT_ID=""', 'GITHUB_CLIENT_SECRET=""'],
};

export function templatesRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), "../templates");
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/template-manifest.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/template-manifest.ts test/unit/template-manifest.test.ts
git commit -m "feat: add template manifest with db variants"
```

---

## Task 7: Scaffold pipeline + integration tests

**Files:**
- Create: `src/scaffold.ts`
- Create: `test/fixtures/template/base/{README.md,package.json,.env.example}`
- Create: `test/fixtures/template/variants/{postgresql,mongodb}/...` (all files listed in the manifest for those DBs)
- Test: `test/integration/scaffold.test.ts`

**Interfaces:**
- Consumes:
  - `GenerateOptions` from `src/options.ts`
  - `validateProjectName`, `assertTargetAvailable` from `src/validators.ts`
  - `renderTemplate`, `isTextFile` from `src/render.ts`
  - `dbVariants`, `sharedDependencies`, `sharedDevDependencies`, `authEnvEntries`, `templatesRoot` from `src/template-manifest.ts`
- Produces: `scaffold(options: GenerateOptions): Promise<void>` — performs the full pipeline into `<cwd>/<projectName>`.

- [ ] **Step 1: Write the failing integration test**

`test/integration/scaffold.test.ts`:
```ts
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { scaffold } from "../../src/scaffold";

const tmp = mkdtempSync(join(tmpdir(), "starter-gen-scaffold-"));

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function read(target: string, rel: string) {
  return readFileSync(join(target, rel), "utf8");
}

describe("scaffold (postgresql)", () => {
  const target = join(tmp, "pg-app");
  beforeAll(async () => {
    await scaffold({ projectName: "pg-app", db: "postgresql", providers: ["email", "google"], pm: "bun", install: false, force: false });
  });

  it("renders tokens in copied files", () => {
    expect(read(target, "README.md")).toContain("pg-app");
  });
  it("overlays the postgresql variant", () => {
    expect(read(target, "prisma/schema.prisma")).toContain('provider = "postgresql"');
    expect(read(target, "lib/db.ts")).toContain('"@prisma/adapter-pg"');
    expect(read(target, "prisma.config.ts")).toContain("defineConfig");
  });
  it("composes package.json with shared + variant deps", () => {
    const pkg = JSON.parse(read(target, "package.json"));
    expect(pkg.name).toBe("pg-app");
    expect(pkg.dependencies["better-auth"]).toBeDefined();
    expect(pkg.dependencies["@prisma/adapter-pg"]).toBeDefined();
    expect(pkg.devDependencies["@prisma/client"]).toMatch(/^\^7/);
    expect(pkg.devDependencies.husky).toBeDefined();
    expect(pkg.scripts.postinstall).toBe("prisma generate");
    expect(pkg.scripts.prepare).toBe("husky");
  });
  it("appends OAuth env placeholders", () => {
    const env = read(target, ".env.example");
    expect(env).toContain("BETTER_AUTH_SECRET");
    expect(env).toContain("DATABASE_URL");
    expect(env).toContain("GOOGLE_CLIENT_ID");
    expect(env).not.toContain("GITHUB_CLIENT_ID");
  });
  it("copies dotfiles and binary-safe render skips", () => {
    expect(existsSync(join(target, ".gitignore"))).toBe(true);
  });
});

describe("scaffold (mongodb)", () => {
  const target = join(tmp, "mongo-app");
  beforeAll(async () => {
    await scaffold({ projectName: "mongo-app", db: "mongodb", providers: ["email"], pm: "npm", install: false, force: false });
  });
  it("uses prisma 6 schema style and no prisma.config.ts", () => {
    expect(read(target, "prisma/schema.prisma")).toContain('provider = "mongodb"');
    expect(read(target, "prisma/schema.prisma")).toContain('@map("_id")');
    expect(existsSync(join(target, "prisma.config.ts"))).toBe(false);
    expect(read(target, "lib/db.ts")).toContain('from "@prisma/client"');
    const pkg = JSON.parse(read(target, "package.json"));
    expect(pkg.devDependencies["@prisma/client"]).toMatch(/^\^6/);
  });
  it("only appends selected provider placeholders", () => {
    const env = read(target, ".env.example");
    expect(env).not.toContain("GOOGLE_CLIENT_ID");
    expect(env).not.toContain("GITHUB_CLIENT_ID");
  });
});

describe("scaffold errors", () => {
  it("rejects invalid names via validator", async () => {
    await expect(
      scaffold({ projectName: "Bad Name", db: "sqlite", providers: ["email"], pm: "npm", install: false, force: false }),
    ).rejects.toThrow(/not a valid project name/);
  });
  it("refuses to overwrite non-empty dir without force", async () => {
    await expect(
      scaffold({ projectName: "pg-app", db: "sqlite", providers: ["email"], pm: "npm", install: false, force: false }),
    ).rejects.toThrow(/--force/);
  });
  it("overwrites an existing non-empty dir when force is true", async () => {
    await scaffold({ projectName: "pg-app", db: "sqlite", providers: ["email"], pm: "npm", install: false, force: true });
    expect(read(target, "prisma/schema.prisma")).toContain('provider = "sqlite"');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/integration/scaffold.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Create fixture template**

`test/fixtures/template/base/README.md`:
```md
# {{projectName}}

Generated by starter-gen.
```

`test/fixtures/template/base/package.json`:
```json
{
  "name": "{{projectName}}",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "postinstall": "prisma generate",
    "prepare": "husky"
  },
  "dependencies": {},
  "devDependencies": {}
}
```

`test/fixtures/template/base/.env.example`:
```env
DATABASE_URL="placeholder"
BETTER_AUTH_SECRET="placeholder"
```

`test/fixtures/template/variants/postgresql/prisma/schema.prisma`:
```prisma
datasource db {
  provider = "postgresql"
}
```

`test/fixtures/template/variants/postgresql/.env.example`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/{{projectName}}"
BETTER_AUTH_SECRET="change-me-with-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
```

`test/fixtures/template/variants/postgresql/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/adapter-pg";
```

`test/fixtures/template/variants/postgresql/prisma.config.ts`:
```ts
import { defineConfig } from "prisma/config";
export default defineConfig({ schema: "prisma/schema.prisma" });
```

`test/fixtures/template/variants/mongodb/prisma/schema.prisma`:
```prisma
datasource db {
  provider = "mongodb"
}

model User {
  id String @id @map("_id")
}
```

`test/fixtures/template/variants/mongodb/.env.example`:
```env
DATABASE_URL="mongodb+srv://user:pass@cluster.mongodb.net/{{projectName}}"
```

`test/fixtures/template/variants/mongodb/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";
export const db = new PrismaClient();
```

- [ ] **Step 4: Write minimal implementation**

`src/scaffold.ts`:
```ts
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { resolve } from "node:path";
import pc from "picocolors";
import type { GenerateOptions } from "./options";
import { getInstallCommand } from "./package-manager";
import { isTextFile, renderTemplate } from "./render";
import {
  authEnvEntries,
  dbVariants,
  sharedDependencies,
  sharedDevDependencies,
  templatesRoot,
} from "./template-manifest";
import { assertTargetAvailable, validateProjectName } from "./validators";

async function copyDir(src: string, dest: string) {
  await cp(src, dest, { recursive: true, force: true });
}

async function renderDir(dir: string, tokens: Record<string, string>) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await renderDir(full, tokens);
    } else if (isTextFile(entry.name)) {
      const content = await readFile(full, "utf8");
      await writeFile(full, renderTemplate(content, tokens));
    }
  }
}

async function composePackageJson(target: string, options: GenerateOptions) {
  const variant = dbVariants[options.db];
  const dependencies = { ...sharedDependencies, ...variant.dependencies };
  const devDependencies = { ...sharedDevDependencies, ...variant.devDependencies };
  const pkg = JSON.parse(await readFile(join(target, "package.json"), "utf8"));
  pkg.name = options.projectName;
  pkg.dependencies = dependencies;
  pkg.devDependencies = devDependencies;
  await writeFile(join(target, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`);
}

async function appendAuthEnv(target: string, providers: GenerateOptions["providers"]) {
  const envPath = join(target, ".env.example");
  const lines: string[] = providers.flatMap((p) => authEnvEntries[p]);
  if (lines.length > 0) {
    const env = await readFile(envPath, "utf8");
    await writeFile(envPath, `${env}\n# OAuth providers (uncomment/fill only what you use)\n${lines.join("\n")}\n`);
  }
}

function run(command: string, args: string[], cwd: string) {
  execSync([command, ...args].join(" "), { cwd, stdio: "inherit" });
}

function isInsideRepo(cwd: string): boolean {
  try {
    execSync("git rev-parse --is-inside-work-tree", { cwd, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export async function scaffold(options: GenerateOptions): Promise<void> {
  const { projectName, db, providers, pm, install, force } = options;
  validateProjectName(projectName);

  const target = resolve(process.cwd(), projectName);
  assertTargetAvailable(target, force);

  const root = templatesRoot();
  const variant = dbVariants[db];

  try {
    await mkdir(target, { recursive: true });
    await copyDir(join(root, "base"), target);

    const variantDir = join(root, "variants", db);
    for (const rel of variant.files) {
      const dest = join(target, rel);
      await mkdir(dirname(dest), { recursive: true });
      await cp(join(variantDir, rel), dest, { force: true });
    }

    const tokens: Record<string, string> = {
      projectName,
      dbProvider: db,
      prismaVersion: variant.prismaVersion,
      prismaClientVersion: variant.prismaClientVersion,
    };
    await renderDir(target, tokens);
    await composePackageJson(target, options);
    await appendAuthEnv(target, providers);

    if (!isInsideRepo(target)) {
      run("git", ["init"], target);
    }

    if (install && pm) {
      const [cmd, ...rest] = getInstallCommand(pm).install.split(" ");
      run(cmd, rest, target);
      process.stdout.write(`\n${pc.green("Installed dependencies.")}\n`);
    }

    console.log(pc.green(`\n${projectName} scaffolded successfully.`));
    console.log(`Next steps:`);
    console.log(`  cd ${projectName}`);
    console.log(`  cp .env.example .env  # then fill in DATABASE_URL and BETTER_AUTH_SECRET`);
    console.log(`  ${pm ? getInstallCommand(pm).run : "npm run"} db:generate`);
    console.log(`  ${pm ? getInstallCommand(pm).run : "npm run"} db:push`);
    console.log(`  ${pm ? getInstallCommand(pm).run : "npm run"} dev`);
  } catch (err) {
    await rm(target, { recursive: true, force: true });
    throw err;
  }
}
```

> Note: the `run` call for install passes args awkwardly for the fixture tests, which always use `install: false`. For real installs, Task 17 exercises the path end-to-end; if `execSync` arg quoting is fragile on Windows, replace with `spawnSync` passing args as an array (see Task 17 note).

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run test/integration/scaffold.test.ts`
Expected: PASS (all cases).

- [ ] **Step 6: Typecheck + lint**

Run: `npm run typecheck`
Run: `npm run lint`
Expected: both pass. Fix any violations.

- [ ] **Step 7: Commit**

```bash
git add src/scaffold.ts test/fixtures/template test/integration/scaffold.test.ts
git commit -m "feat: add scaffold pipeline with integration tests"
```

---

## Task 8: CLI entry, prompts, help text

**Files:**
- Create: `src/cli.ts`
- Modify: `src/index.ts`
- Test: `test/unit/cli.test.ts` (exercises `runPromptFlow` with injected prompt functions)

**Interfaces:**
- Consumes: `parseArgs`, `resolveOptions`, `MissingField` from `src/options.ts`; `validateProjectName` from `src/validators.ts`; `detectPackageManager` from `src/package-manager.ts`; `scaffold` from `src/scaffold.ts`.
- Produces: `src/cli.ts` exports `runPrompts(missing: MissingField[]): Promise<ParsedArgs>`; `src/index.ts` exports `main(argv: string[]): Promise<number>` (returns exit code; never throws to the caller).

- [ ] **Step 1: Write the failing test**

`test/unit/cli.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { runPrompts } from "../../src/cli";

vi.mock("@clack/prompts", () => {
  const text = vi.fn(async (o) => o.initialValue ?? "demo");
  const select = vi.fn(async (o) => o.options[0].value);
  const multiselect = vi.fn(async (o) => o.options.map((x: { value: string }) => x.value));
  return { text, select, multiselect, isCancel: (v: unknown) => v === "__cancel__", cancel: vi.fn() };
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/cli.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

`src/cli.ts`:
```ts
import { cancel, isCancel, multiselect, select, text } from "@clack/prompts";
import type { MissingField, ParsedArgs } from "./options";

export async function runPrompts(missing: MissingField[]): Promise<ParsedArgs> {
  const out: ParsedArgs = {};

  if (missing.includes("projectName")) {
    const value = await text({ message: "Project name?", placeholder: "my-app" });
    if (isCancel(value) || typeof value !== "string") cancel("Operation cancelled.");
    out.projectName = value as string;
  }

  if (missing.includes("db")) {
    const value = await select({
      message: "Which database?",
      options: [
        { value: "postgresql", label: "PostgreSQL" },
        { value: "mysql", label: "MySQL" },
        { value: "sqlite", label: "SQLite" },
        { value: "mongodb", label: "MongoDB (Prisma 6)" },
      ],
    });
    if (isCancel(value)) cancel("Operation cancelled.");
    out.db = value as string;
  }

  if (missing.includes("providers")) {
    const value = await multiselect({
      message: "Which auth providers?",
      options: [
        { value: "email", label: "Email & password", hint: "always enabled" },
        { value: "google", label: "Google" },
        { value: "github", label: "GitHub" },
      ],
      required: true,
    });
    if (isCancel(value)) cancel("Operation cancelled.");
    out.providers = Array.isArray(value) ? value.join(",") : "email";
  }

  if (missing.includes("pm")) {
    const value = await select({
      message: "Which package manager?",
      options: [
        { value: "bun", label: "bun" },
        { value: "npm", label: "npm" },
        { value: "pnpm", label: "pnpm" },
      ],
    });
    if (isCancel(value)) cancel("Operation cancelled.");
    out.pm = value as string;
  }

  return out;
}
```

`src/index.ts`:
```ts
import { pathToFileURL } from "node:url";
import pc from "picocolors";
import { runPrompts } from "./cli";
import { parseArgs, resolveOptions } from "./options";
import { detectPackageManager } from "./package-manager";
import { scaffold } from "./scaffold";
import { validateProjectName } from "./validators";

export const VERSION = "0.1.0";

function help() {
  console.log(`${pc.bold("starter-gen")} — scaffold a Next.js boilerplate with Better Auth, tRPC, Prisma, and Tailwind.

Usage:
  starter-gen <project-name> [options]

Options:
  --db <database>       postgresql | mysql | sqlite | mongodb (default: postgresql)
  --providers <list>    comma-separated: email, google, github (default: email,google)
  --pm <manager>        bun | npm | pnpm (default: auto-detect)
  --no-install          skip dependency installation
  --force               overwrite a non-empty target directory
  --yes, -y             use all defaults without prompting
  --help, -h            show this help
  --version, -v         print version`);
}

export async function main(argv: string[]): Promise<number> {
  const args = parseArgs(argv);

  if (args.help) {
    help();
    return 0;
  }
  if (args.version) {
    console.log(VERSION);
    return 0;
  }

  try {
    let { options, missing } = resolveOptions(args);
    const interactive = Boolean(process.stdin.isTTY);

    if (missing.length > 0 && interactive && !args.yes) {
      const answers = await runPrompts(missing);
      ({ options } = resolveOptions({ ...args, ...answers }));
    } else if (missing.length > 0 && !args.yes) {
      console.error(
        pc.red(`Missing required options in non-interactive mode: ${missing.join(", ")}.`),
      );
      console.error(pc.red("Run with --help to see available options, or use --yes for defaults."));
      return 1;
    }

    validateProjectName(options.projectName);
    options.pm = options.pm ?? detectPackageManager();

    await scaffold(options);
    return 0;
  } catch (err) {
    console.error(pc.red(err instanceof Error ? err.message : String(err)));
    return 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  process.exitCode = await main(process.argv.slice(2));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/cli.test.ts`
Expected: PASS.

- [ ] **Step 5: Build and smoke test the CLI**

Run: `npm run build`
Run: `node dist/index.js --help`
Run: `node dist/index.js --version`
Expected: help text and `0.1.0` print without errors.

- [ ] **Step 6: Typecheck + lint**

Run: `npm run typecheck`
Run: `npm run lint`
Expected: both pass.

- [ ] **Step 7: Commit**

```bash
git add src/cli.ts src/index.ts test/unit/cli.test.ts
git commit -m "feat: add CLI entry with interactive prompts"
```

---

## Task 9: Base template — config files and app shell

**Files:**
- Create under `templates/base/`: `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `components.json`, `biome.json`, `.gitignore`, `next-env.d.ts`, `app/globals.css`, `app/layout.tsx`, `lib/utils.ts`, `hooks/use-mobile.ts`, `package.json`
- Test: `test/unit/base-template.test.ts` (asserts presence + token usage + required scripts)

**Interfaces:**
- Consumes: nothing from the CLI (pure template files).
- Produces: the real `templates/base/` shell that Tasks 10–16 extend. `package.json` here is the base manifest composed by `scaffold.composePackageJson`.

- [ ] **Step 1: Write the failing test**

`test/unit/base-template.test.ts`:
```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("base template config", () => {
  it("has required root config files", () => {
    for (const f of ["next.config.ts", "tsconfig.json", "postcss.config.mjs", "components.json", "biome.json", ".gitignore", "next-env.d.ts"]) {
      expect(existsSync(join(base, f)), f).toBe(true);
    }
  });
  it("maps @/* to root in tsconfig", () => {
    const tsconfig = JSON.parse(readFileSync(join(base, "tsconfig.json"), "utf8"));
    expect(tsconfig.compilerOptions.paths["@/*"]).toEqual(["./*"]);
  });
  it("package.json uses the project name token and empty dep maps", () => {
    const pkg = JSON.parse(readFileSync(join(base, "package.json"), "utf8"));
    expect(pkg.name).toBe("{{projectName}}");
    expect(pkg.dependencies).toEqual({});
    expect(pkg.devDependencies).toEqual({});
    expect(pkg.scripts.postinstall).toBe("prisma generate");
    expect(pkg.scripts.prepare).toBe("husky");
  });
  it("globals.css imports tailwindcss", () => {
    const css = readFileSync(join(base, "app/globals.css"), "utf8");
    expect(css).toContain('@import "tailwindcss"');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/base-template.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create base config files**

`templates/base/package.json`:
```json
{
  "name": "{{projectName}}",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "biome check .",
    "format": "biome format --write .",
    "fix": "biome check --write .",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio",
    "db:seed": "tsx scripts/seed.ts",
    "prepare": "husky",
    "postinstall": "prisma generate"
  },
  "dependencies": {},
  "devDependencies": {}
}
```

`templates/base/next.config.ts`:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/adapter-pg",
    "@prisma/adapter-mariadb",
    "@prisma/adapter-better-sqlite3",
    "pg",
    "mariadb",
    "better-sqlite3",
  ],
};

export default nextConfig;
```

`templates/base/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`templates/base/postcss.config.mjs`:
```js
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

`templates/base/components.json`:
```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "iconLibrary": "lucide"
}
```

`templates/base/biome.json` (schema for the installed Biome 2.x; `npx biome migrate --write` normalizes it):
```json
{
  "$schema": "https://biomejs.dev/schemas/2.5.7/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": {
    "ignoreUnknown": true,
    "includes": ["**", "!**/node_modules", "!**/.next", "!**/generated"]
  },
  "formatter": { "enabled": true, "indentStyle": "space", "indentWidth": 2 },
  "linter": { "enabled": true, "rules": { "preset": "recommended" } },
  "javascript": {
    "formatter": { "quoteStyle": "double", "semicolons": "always" }
  }
}
```

`templates/base/.gitignore`:
```
node_modules/
.next/
out/
build/
dist/
.env
.env.*.local
!.env.example
generated/
*.log
.DS_Store
```

`templates/base/next-env.d.ts`:
```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited
// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.
```

`templates/base/app/globals.css`:
```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --destructive-foreground: oklch(0.985 0 0);
  --border: oklch(0.922 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.708 0 0);
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.145 0 0);
  --sidebar-primary: oklch(0.205 0 0);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.97 0 0);
  --sidebar-accent-foreground: oklch(0.205 0 0);
  --sidebar-border: oklch(0.922 0 0);
  --sidebar-ring: oklch(0.708 0 0);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --destructive-foreground: oklch(0.985 0 0);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.556 0 0);
  --sidebar: oklch(0.205 0 0);
  --sidebar-foreground: oklch(0.985 0 0);
  --sidebar-primary: oklch(0.488 0.243 264.376);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.269 0 0);
  --sidebar-accent-foreground: oklch(0.985 0 0);
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: oklch(0.556 0 0);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

`templates/base/app/layout.tsx`:
```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TRPCReactProvider } from "@/lib/trpc/provider";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "{{projectName}}",
  description: "Generated by starter-gen",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <TRPCReactProvider>{children}</TRPCReactProvider>
      </body>
    </html>
  );
}
```

`templates/base/lib/utils.ts`:
```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

`templates/base/hooks/use-mobile.ts`:
```ts
import * as React from "react";

const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/base-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base test/unit/base-template.test.ts
git commit -m "feat: add base template config and app shell"
```

---

## Task 10: shadcn/ui components

**Files:**
- Create under `templates/base/components/ui/`: `button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `avatar.tsx`, `dropdown-menu.tsx`, `separator.tsx`, `skeleton.tsx`, `sheet.tsx`, `tooltip.tsx`, `sidebar.tsx` (generated by the shadcn CLI)
- Modify (auto): `templates/base/components.json`, `templates/base/app/globals.css`, `templates/base/package.json` (deps added here are superseded by the manifest at scaffold time — do not commit dep changes to the manifest separately; the manifest already includes `tw-animate-css` and the shadcn runtime deps)
- Test: `test/unit/shadcn.test.ts` (asserts each expected file exists)

**Interfaces:**
- Produces: the `components/ui/` set that `app-sidebar.tsx`, forms, and `user-nav.tsx` import in later tasks.

- [ ] **Step 1: Write the failing test**

`test/unit/shadcn.test.ts`:
```ts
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
    ]) {
      expect(existsSync(join(ui, name)), name).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/shadcn.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Generate the components with the shadcn CLI**

```bash
cd templates/base
npx shadcn@latest add button card input label avatar dropdown-menu separator skeleton sheet tooltip sidebar --yes
```

Expected: files created under `components/ui/`. If the network is unavailable, fetch the same items via the shadcn registry (e.g. `@shadcn/button`, `@shadcn/card`, `@shadcn/input`, `@shadcn/label`, `@shadcn/avatar`, `@shadcn/dropdown-menu`, `@shadcn/separator`, `@shadcn/skeleton`, `@shadcn/sheet`, `@shadcn/tooltip`, `@shadcn/sidebar`) and write each `*.tsx` into `components/ui/` verbatim.

Verify `app/globals.css` still contains `@import "tailwindcss"` and that `components.json` was not altered in a way that breaks the alias block from Task 9. Revert any `package.json` dependency edits made by the CLI (the manifest in Task 6 already pins those deps).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/shadcn.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/components/ui templates/base/components.json templates/base/app/globals.css
git commit -m "feat: add shadcn/ui components to base template"
```

---

## Task 11: tRPC core + client

**Files:**
- Create: `templates/base/server/trpc/trpc.ts`, `templates/base/server/trpc/context.ts`, `templates/base/server/trpc/server.ts`, `templates/base/server/trpc/routers/_app.ts`, `templates/base/lib/trpc/client.ts`, `templates/base/lib/trpc/provider.tsx`, `templates/base/app/api/trpc/[trpc]/route.ts`
- Test: `test/unit/trpc-template.test.ts`

**Interfaces:**
- Consumes: `appRouter`/`authRouter` (added in Task 12). The `routers/_app.ts` in this task imports `authRouter` from `@/features/auth/server/auth-router`; keep that import but let Task 12 provide the file — the unit test here only checks file existence and key exports, not compilation of the whole app.
- Produces:
  - `createTRPCRouter`, `createCallerFactory`, `publicProcedure`, `protectedProcedure` from `server/trpc/trpc.ts`
  - `createTRPCContext({ headers: Headers })` → `Promise<{ db, headers, session }>` from `server/trpc/context.ts`
  - `serverClient` from `server/trpc/server.ts`
  - `api` from `lib/trpc/client.ts`, `TRPCReactProvider` from `lib/trpc/provider.tsx`

- [ ] **Step 1: Write the failing test**

`test/unit/trpc-template.test.ts`:
```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("tRPC template", () => {
  const required = [
    "server/trpc/trpc.ts",
    "server/trpc/context.ts",
    "server/trpc/server.ts",
    "server/trpc/routers/_app.ts",
    "lib/trpc/client.ts",
    "lib/trpc/provider.tsx",
    "app/api/trpc/[trpc]/route.ts",
  ];
  it("has all core files", () => {
    for (const f of required) expect(existsSync(join(base, f)), f).toBe(true);
  });
  it("exposes router and procedure helpers", () => {
    const trpc = readFileSync(join(base, "server/trpc/trpc.ts"), "utf8");
    for (const name of ["createTRPCRouter", "createCallerFactory", "publicProcedure", "protectedProcedure"]) {
      expect(trpc).toContain(name);
    }
  });
  it("route handler uses fetchRequestHandler at /api/trpc", () => {
    const route = readFileSync(join(base, "app/api/trpc/[trpc]/route.ts"), "utf8");
    expect(route).toContain("fetchRequestHandler");
    expect(route).toContain('endpoint: "/api/trpc"');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/trpc-template.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create tRPC files**

`templates/base/server/trpc/context.ts`:
```ts
import { auth } from "@/features/auth/lib/auth";
import { db } from "@/lib/db";

export async function createTRPCContext(opts: { headers: Headers }) {
  const session = await auth.api.getSession({ headers: opts.headers });
  return { db, headers: opts.headers, session };
}
```

`templates/base/server/trpc/trpc.ts`:
```ts
import { initTRPC, TRPCError } from "@trpc/server";
import type { createTRPCContext } from "./context";

const t = initTRPC
  .context<Awaited<ReturnType<typeof createTRPCContext>>>()
  .create();

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const publicProcedure = t.procedure;

const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { ...ctx, user: ctx.session.user } });
});

export const protectedProcedure = t.procedure.use(isAuthed);
```

`templates/base/server/trpc/server.ts`:
```ts
import { headers } from "next/headers";
import { appRouter } from "./routers/_app";
import { createTRPCContext } from "./context";

export const serverClient = appRouter.createCaller(async () =>
  createTRPCContext({ headers: await headers() }),
);
```

`templates/base/server/trpc/routers/_app.ts`:
```ts
import { authRouter } from "@/features/auth/server/auth-router";
import { createTRPCRouter } from "../trpc";

export const appRouter = createTRPCRouter({
  auth: authRouter,
});

export type AppRouter = typeof appRouter;
```

`templates/base/lib/trpc/client.ts`:
```ts
import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "@/server/trpc/routers/_app";

export const api = createTRPCReact<AppRouter>();
```

`templates/base/lib/trpc/provider.tsx`:
```tsx
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { useState } from "react";
import { api } from "./client";

export function TRPCReactProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [trpcClient] = useState(() =>
    api.createClient({
      links: [
        httpBatchLink({
          url: "/api/trpc",
        }),
      ],
    }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <api.Provider client={trpcClient} queryClient={queryClient}>
        {children}
      </api.Provider>
    </QueryClientProvider>
  );
}
```

`templates/base/app/api/trpc/[trpc]/route.ts`:
```ts
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { createTRPCContext } from "@/server/trpc/context";
import { appRouter } from "@/server/trpc/routers/_app";

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: (opts) => createTRPCContext({ headers: opts.req.headers }),
  });

export { handler as GET, handler as POST };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/trpc-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/server templates/base/lib/trpc "templates/base/app/api/trpc" test/unit/trpc-template.test.ts
git commit -m "feat: add tRPC core to base template"
```

---

## Task 12: Better Auth feature + auth router

**Files:**
- Create: `templates/base/features/auth/lib/auth.ts`, `templates/base/features/auth/lib/auth-client.ts`, `templates/base/features/auth/lib/auth-routes.ts`, `templates/base/features/auth/server/auth-router.ts`, `templates/base/features/auth/components/sign-out-button.tsx`, `templates/base/features/auth/components/user-nav.tsx`, `templates/base/app/api/auth/[...all]/route.ts`
- Test: `test/unit/auth-template.test.ts`

**Interfaces:**
- Consumes: `{{dbProvider}}` token (filled by scaffold), `db` from `@/lib/db`, `createTRPCRouter`/`protectedProcedure`/`publicProcedure` from `server/trpc/trpc.ts`.
- Produces:
  - `auth` (Better Auth instance) from `features/auth/lib/auth.ts`
  - `authClient` from `features/auth/lib/auth-client.ts`
  - `authRouter` with procedures `me`, `updateProfile`, `changePassword`
  - `SignOutButton`, `UserNav` components

- [ ] **Step 1: Write the failing test**

`test/unit/auth-template.test.ts`:
```ts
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
    const route = readFileSync(join(base, "app/api/auth/[...all]/route.ts"), "utf8");
    expect(route).toContain("toNextJsHandler");
  });
  it("auth router has me/updateProfile/changePassword", () => {
    const router = readFileSync(join(base, "features/auth/server/auth-router.ts"), "utf8");
    expect(router).toContain("me");
    expect(router).toContain("updateProfile");
    expect(router).toContain("changePassword");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create auth files**

`templates/base/features/auth/lib/auth.ts`:
```ts
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { db } from "@/lib/db";

const socialProviders = {
  ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {}),
  ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ? {
        github: {
          clientId: process.env.GITHUB_CLIENT_ID,
          clientSecret: process.env.GITHUB_CLIENT_SECRET,
        },
      }
    : {}),
};

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "{{dbProvider}}" }),
  emailAndPassword: {
    enabled: true,
  },
  socialProviders,
});
```

`templates/base/features/auth/lib/auth-client.ts`:
```ts
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
```

`templates/base/features/auth/lib/auth-routes.ts`:
```ts
export const authRoutes = ["/signin", "/signup"];

export const protectedRoutes = ["/dashboard", "/settings"];
```

`templates/base/features/auth/server/auth-router.ts`:
```ts
import { z } from "zod";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "@/server/trpc/trpc";
import { auth } from "../lib/auth";

export const authRouter = createTRPCRouter({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.session?.user) return null;
    return { user: ctx.session.user };
  }),

  updateProfile: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: ctx.user.id },
        data: { name: input.name },
      });
    }),

  changePassword: protectedProcedure
    .input(
      z.object({
        currentPassword: z.string().min(8),
        newPassword: z.string().min(8),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return auth.api.changePassword({
        body: {
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
        },
        headers: ctx.headers,
      });
    }),
});
```

`templates/base/features/auth/components/sign-out-button.tsx`:
```tsx
"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "../lib/auth-client";

export function SignOutButton() {
  const router = useRouter();

  async function onSignOut() {
    await authClient.signOut();
    router.push("/signin");
    router.refresh();
  }

  return (
    <Button variant="ghost" className="w-full justify-start gap-2" onClick={onSignOut}>
      <LogOut className="size-4" />
      Sign out
    </Button>
  );
}
```

`templates/base/features/auth/components/user-nav.tsx`:
```tsx
"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { authClient } from "../lib/auth-client";
import { SignOutButton } from "./sign-out-button";

export function UserNav() {
  const { data: session } = authClient.useSession();
  const name = session?.user.name ?? "User";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center rounded-full outline-none" type="button">
          <Avatar>
            <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{name}</span>
            <span className="text-xs text-muted-foreground">{session?.user.email}</span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/settings">Settings</a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="p-0">
          <SignOutButton />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

`templates/base/app/api/auth/[...all]/route.ts`:
```ts
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/features/auth/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/features/auth "templates/base/app/api/auth" test/unit/auth-template.test.ts
git commit -m "feat: add Better Auth feature to base template"
```

---

## Task 13: Landing + auth pages + shared components

**Files:**
- Create: `templates/base/app/(marketing)/layout.tsx`, `templates/base/app/(marketing)/page.tsx`, `templates/base/app/(auth)/layout.tsx`, `templates/base/app/(auth)/signin/page.tsx`, `templates/base/app/(auth)/signin/_components/sign-in-form.tsx`, `templates/base/app/(auth)/signup/page.tsx`, `templates/base/app/(auth)/signup/_components/sign-up-form.tsx`, `templates/base/components/brand-logo.tsx`, `templates/base/components/theme-provider.tsx`
- Test: `test/unit/marketing-template.test.ts`

**Interfaces:**
- Consumes: `authClient`, shadcn `Button`, `Card`, `Input`, `Label`.
- Produces: navigable marketing + auth pages wired to Better Auth.

- [ ] **Step 1: Write the failing test**

`test/unit/marketing-template.test.ts`:
```ts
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
    const form = readFileSync(join(base, "app/(auth)/signin/_components/sign-in-form.tsx"), "utf8");
    expect(form).toContain("authClient.signIn.email");
  });
  it("landing page uses the project name token", () => {
    const page = readFileSync(join(base, "app/(marketing)/page.tsx"), "utf8");
    expect(page).toContain("{{projectName}}");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/marketing-template.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create the files**

`templates/base/components/brand-logo.tsx`:
```tsx
import { Sparkles } from "lucide-react";

export function BrandLogo() {
  return (
    <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
      <Sparkles className="size-4" />
    </div>
  );
}
```

`templates/base/components/theme-provider.tsx`:
```tsx
"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

export function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props} />;
}
```

`templates/base/app/(marketing)/layout.tsx`:
```tsx
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <BrandLogo />
            <span className="font-semibold">{{projectName}}</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/signin" className="text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="text-muted-foreground hover:text-foreground">
              Sign up
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        {{projectName}} — generated by starter-gen
      </footer>
    </div>
  );
}
```

`templates/base/app/(marketing)/page.tsx`:
```tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <section className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-24 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{{projectName}}</h1>
      <p className="max-w-2xl text-lg text-muted-foreground">
        A Next.js starter with Better Auth, tRPC, Prisma, and Tailwind CSS — generated by
        starter-gen.
      </p>
      <div className="flex gap-4">
        <Button asChild size="lg">
          <Link href="/signup">Get started</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/signin">Sign in</Link>
        </Button>
      </div>
    </section>
  );
}
```

`templates/base/app/(auth)/layout.tsx`:
```tsx
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">{children}</div>
  );
}
```

`templates/base/app/(auth)/signin/page.tsx`:
```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./_components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-foreground underline underline-offset-4">
            Sign up
          </Link>
        </p>
      </div>
      <SignInForm />
    </div>
  );
}
```

`templates/base/app/(auth)/signin/_components/sign-in-form.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/features/auth/lib/auth-client";

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: authError } = await authClient.signIn.email({ email, password });
    setLoading(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Sign in to your account</CardDescription>
      </CardHeader>
      <form onSubmit={onSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
```

`templates/base/app/(auth)/signup/page.tsx`:
```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./_components/sign-up-form";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">Create an account</h1>
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/signin" className="text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
      <SignUpForm />
    </div>
  );
}
```

`templates/base/app/(auth)/signup/_components/sign-up-form.tsx`:
```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/features/auth/lib/auth-client";

export function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: authError } = await authClient.signUp.email({ name, email, password });
    setLoading(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign up</CardTitle>
        <CardDescription>Create a new account</CardDescription>
      </CardHeader>
      <form onSubmit={onSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating account…" : "Create account"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/marketing-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/app "templates/base/components/brand-logo.tsx" "templates/base/components/theme-provider.tsx" test/unit/marketing-template.test.ts
git commit -m "feat: add marketing and auth pages to base template"
```

---

## Task 14: Dashboard shell + example pages

**Files:**
- Create: `templates/base/components/app-sidebar.tsx`, `templates/base/app/(dashboard)/layout.tsx`, `templates/base/app/(dashboard)/dashboard/page.tsx`, `templates/base/app/(dashboard)/settings/page.tsx`, `templates/base/app/(dashboard)/settings/_components/settings-form.tsx`
- Test: `test/unit/dashboard-template.test.ts`

**Interfaces:**
- Consumes: `auth.api.getSession` (auth.ts), `serverClient` (`server/trpc/server.ts`), `api` (`lib/trpc/client.ts`), shadcn `Sidebar` family, `SignOutButton`/`UserNav`, `authClient`.
- Produces: protected dashboard route group with sidebar, a tRPC-driven dashboard page, and a settings page with profile/password forms.

- [ ] **Step 1: Write the failing test**

`test/unit/dashboard-template.test.ts`:
```ts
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
    const layout = readFileSync(join(base, "app/(dashboard)/layout.tsx"), "utf8");
    expect(layout).toContain("redirect");
    expect(layout).toContain('"/signin"');
  });
  it("dashboard page fetches through tRPC server caller", () => {
    const page = readFileSync(join(base, "app/(dashboard)/dashboard/page.tsx"), "utf8");
    expect(page).toContain("serverClient.auth.me");
  });
  it("settings form uses tRPC mutations", () => {
    const form = readFileSync(join(base, "app/(dashboard)/settings/_components/settings-form.tsx"), "utf8");
    expect(form).toContain("updateProfile");
    expect(form).toContain("changePassword");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/dashboard-template.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create the files**

`templates/base/components/app-sidebar.tsx`:
```tsx
"use client";

import { Home, Settings, User } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { authClient } from "@/features/auth/lib/auth-client";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

const items = [
  { title: "Dashboard", url: "/dashboard", icon: Home },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const { data: session } = authClient.useSession();

  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <BrandLogo />
                <span className="font-semibold">{{projectName}}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <Link href={item.url}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
          <User className="size-4" />
          <span className="truncate">{session?.user.name ?? "User"}</span>
        </div>
        <SignOutButton />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
```

`templates/base/app/(dashboard)/layout.tsx`:
```tsx
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { auth } from "@/features/auth/lib/auth";
import { UserNav } from "@/features/auth/components/user-nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/signin");

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 items-center justify-end border-b px-6">
          <UserNav />
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
```

`templates/base/app/(dashboard)/dashboard/page.tsx`:
```tsx
import { serverClient } from "@/server/trpc/server";

export default async function DashboardPage() {
  const me = await serverClient.auth.me();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-muted-foreground">
        Hello, {me?.user.name}. This page is a Server Component that fetches data through
        tRPC.
      </p>
    </div>
  );
}
```

`templates/base/app/(dashboard)/settings/page.tsx`:
```tsx
import { SettingsForm } from "./_components/settings-form";

export default function SettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <SettingsForm />
    </div>
  );
}
```

`templates/base/app/(dashboard)/settings/_components/settings-form.tsx`:
```tsx
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/trpc/client";

export function SettingsForm() {
  const utils = api.useUtils();
  const { data: me } = api.auth.me.useQuery();

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (me?.user.name) setName(me.user.name);
  }, [me?.user.name]);

  const updateProfile = api.auth.updateProfile.useMutation({
    onSuccess: () => utils.auth.me.invalidate(),
  });
  const changePassword = api.auth.changePassword.useMutation();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Update your display name.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button disabled={updateProfile.isPending || !name} onClick={() => updateProfile.mutate({ name })}>
            {updateProfile.isPending ? "Saving…" : "Save"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Change your account password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button
            disabled={changePassword.isPending}
            onClick={() => changePassword.mutate({ currentPassword, newPassword })}
          >
            {changePassword.isPending ? "Changing…" : "Change password"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/dashboard-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/components/app-sidebar.tsx "templates/base/app/(dashboard)" test/unit/dashboard-template.test.ts
git commit -m "feat: add dashboard shell and example pages to base template"
```

---

## Task 15: Prisma variants (schema, db.ts, config, env)

**Files:**
- Create: `templates/variants/{postgresql,mysql,sqlite,mongodb}/prisma/schema.prisma`, `.env.example`, `lib/db.ts`, and for SQL `prisma.config.ts`
- Modify: `src/scaffold.ts` tokens already include `dbProvider`; no code change needed unless tests reveal it
- Test: `test/unit/prisma-variants.test.ts`

**Interfaces:**
- Consumes: the `dbVariants[...].files` list from Task 6 (must match these files exactly).
- Produces: the four fully-rendered database variants.

- [ ] **Step 1: Write the failing test**

`test/unit/prisma-variants.test.ts`:
```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";
import { dbVariants } from "../../src/template-manifest";

const variants = join(templatesRoot(), "variants");

describe("prisma variants", () => {
  it("every file in the manifest exists on disk", () => {
    for (const variant of Object.values(dbVariants)) {
      for (const rel of variant.files) {
        expect(existsSync(join(variants, variant.db, rel)), `${variant.db}/${rel}`).toBe(true);
      }
    }
  });
  it("SQL schemas use the prisma-client generator and no url", () => {
    for (const db of ["postgresql", "mysql", "sqlite"] as const) {
      const schema = readFileSync(join(variants, db, "prisma/schema.prisma"), "utf8");
      expect(schema).toContain('provider = "prisma-client"');
      expect(schema).toContain('output   = "../generated/prisma"');
      expect(schema).not.toContain("url      = env");
    }
  });
  it("mongodb schema uses prisma-client-js, env url, and _id mapping", () => {
    const schema = readFileSync(join(variants, "mongodb", "prisma/schema.prisma"), "utf8");
    expect(schema).toContain('provider = "prisma-client-js"');
    expect(schema).toContain('url      = env("DATABASE_URL")');
    expect(schema).toContain('@map("_id")');
  });
  it("every schema has the Better Auth models", () => {
    for (const db of ["postgresql", "mysql", "sqlite", "mongodb"] as const) {
      const schema = readFileSync(join(variants, db, "prisma/schema.prisma"), "utf8");
      for (const model of ["User", "Session", "Account", "Verification", "TwoFactor"]) {
        expect(schema, `${db} ${model}`).toContain(`model ${model}`);
      }
    }
  });
  it("env.example has BETTER_AUTH_SECRET and DATABASE_URL", () => {
    for (const db of ["postgresql", "mysql", "sqlite", "mongodb"] as const) {
      const env = readFileSync(join(variants, db, ".env.example"), "utf8");
      expect(env).toContain("BETTER_AUTH_SECRET");
      expect(env).toContain("DATABASE_URL");
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/prisma-variants.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create the SQL schema files**

All three SQL schemas share the model block below (using their own `provider` in the datasource).

`templates/variants/postgresql/prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
}

model User {
  id               String      @id
  name             String
  email            String
  emailVerified    Boolean     @default(false)
  image            String?
  createdAt        DateTime    @default(now())
  updatedAt        DateTime    @updatedAt
  twoFactorEnabled Boolean?    @default(false)
  username         String?
  displayUsername  String?
  sessions         Session[]
  accounts         Account[]
  twofactors       TwoFactor[]

  @@unique([email])
  @@unique([username])
  @@map("user")
}

model Session {
  id        String   @id
  expiresAt DateTime
  token     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  ipAddress String?
  userAgent String?
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([token])
  @@index([userId])
  @@map("session")
}

model Account {
  id                    String    @id
  accountId             String
  providerId            String
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  @@index([userId])
  @@map("account")
}

model Verification {
  id         String   @id
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([identifier])
  @@map("verification")
}

model TwoFactor {
  id                      String    @id
  secret                  String
  backupCodes             String
  userId                  String
  user                    User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  verified                Boolean?  @default(true)
  failedVerificationCount Int?      @default(0)
  lockedUntil             DateTime?

  @@index([secret])
  @@index([userId])
  @@map("twoFactor")
}
```

`templates/variants/mysql/prisma/schema.prisma` — identical to postgresql except:
```prisma
datasource db {
  provider = "mysql"
}
```

`templates/variants/sqlite/prisma/schema.prisma` — identical to postgresql except:
```prisma
datasource db {
  provider = "sqlite"
}
```

- [ ] **Step 4: Create the MongoDB schema file**

`templates/variants/mongodb/prisma/schema.prisma`:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mongodb"
  url      = env("DATABASE_URL")
}

model User {
  id               String      @id @map("_id")
  name             String
  email            String
  emailVerified    Boolean     @default(false)
  image            String?
  createdAt        DateTime    @default(now())
  updatedAt        DateTime    @updatedAt
  twoFactorEnabled Boolean?    @default(false)
  username         String?
  displayUsername  String?
  sessions         Session[]
  accounts         Account[]
  twofactors       TwoFactor[]

  @@unique([email])
  @@unique([username])
  @@map("user")
}

model Session {
  id        String   @id @map("_id")
  expiresAt DateTime
  token     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  ipAddress String?
  userAgent String?
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([token])
  @@index([userId])
  @@map("session")
}

model Account {
  id                    String    @id @map("_id")
  accountId             String
  providerId            String
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  @@index([userId])
  @@map("account")
}

model Verification {
  id         String   @id @map("_id")
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([identifier])
  @@map("verification")
}

model TwoFactor {
  id                      String    @id @map("_id")
  secret                  String
  backupCodes             String
  userId                  String
  user                    User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  verified                Boolean?  @default(true)
  failedVerificationCount Int?      @default(0)
  lockedUntil             DateTime?

  @@index([secret])
  @@index([userId])
  @@map("twoFactor")
}
```

- [ ] **Step 5: Create lib/db.ts per variant**

`templates/variants/postgresql/lib/db.ts`:
```ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
```

`templates/variants/mysql/lib/db.ts`:
```ts
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
```

`templates/variants/sqlite/lib/db.ts`:
```ts
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
```

`templates/variants/mongodb/lib/db.ts`:
```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
```

- [ ] **Step 6: Create prisma.config.ts for SQL variants**

`templates/variants/postgresql/prisma.config.ts` (mysql and sqlite identical):
```ts
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
```

- [ ] **Step 7: Create .env.example per variant**

`templates/variants/postgresql/.env.example`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/{{projectName}}"
BETTER_AUTH_SECRET="change-me-with-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
```

`templates/variants/mysql/.env.example`:
```env
DATABASE_URL="mysql://root:password@localhost:3306/{{projectName}}"
BETTER_AUTH_SECRET="change-me-with-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
```

`templates/variants/sqlite/.env.example`:
```env
DATABASE_URL="file:./dev.db"
BETTER_AUTH_SECRET="change-me-with-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
```

`templates/variants/mongodb/.env.example`:
```env
DATABASE_URL="mongodb+srv://user:password@cluster0.mongodb.net/{{projectName}}?retryWrites=true&w=majority"
BETTER_AUTH_SECRET="change-me-with-openssl-rand-base64-32"
BETTER_AUTH_URL="http://localhost:3000"
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run test/unit/prisma-variants.test.ts`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add templates/variants test/unit/prisma-variants.test.ts
git commit -m "feat: add prisma database variants"
```

---

## Task 16: Husky, seed script, generated README

**Files:**
- Create: `templates/base/.husky/pre-commit`, `templates/base/scripts/seed.ts`, `templates/base/README.md`
- Test: `test/unit/husky-readme.test.ts`

**Interfaces:**
- Consumes: `db` from `@/lib/db` (relative import in seed to avoid tsx path-alias issues).
- Produces: lint gate on commit, runnable seed, onboarding README.

- [ ] **Step 1: Write the failing test**

`test/unit/husky-readme.test.ts`:
```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("husky, seed, readme", () => {
  it("pre-commit runs biome check on staged files", () => {
    const hook = readFileSync(join(base, ".husky/pre-commit"), "utf8");
    expect(hook).toContain("biome check --staged");
  });
  it("seed script exists and uses a relative db import", () => {
    const seed = readFileSync(join(base, "scripts/seed.ts"), "utf8");
    expect(seed).toContain("../lib/db");
  });
  it("README covers env setup and commands", () => {
    const readme = readFileSync(join(base, "README.md"), "utf8");
    expect(readme).toContain(".env.example");
    expect(readme).toContain("db:push");
    expect(readme).toContain("BETTER_AUTH_SECRET");
    expect(readme).toContain("{{projectName}}");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/husky-readme.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create the files**

`templates/base/.husky/pre-commit`:
```
npx --no biome check --staged
```

`templates/base/scripts/seed.ts`:
```ts
import { db } from "../lib/db";

async function main() {
  const user = await db.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: { email: "admin@example.com", name: "Admin" },
  });
  console.log(`Seeded user: ${user.email}`);
}

main().finally(() => db.$disconnect());
```

`templates/base/README.md`:
```md
# {{projectName}}

A Next.js starter generated by [starter-gen](https://www.npmjs.com/package/starter-gen).

## Stack

- Next.js 16 (App Router, Turbopack) + React 19
- Better Auth (email/password + OAuth)
- tRPC v11 — end-to-end typesafe API
- Prisma ({{prismaVersion}}) — see `prisma/schema.prisma`
- Tailwind CSS v4 + shadcn/ui
- Biome (lint + format) + Husky pre-commit

## Getting Started

```bash
cp .env.example .env
```

Fill in `DATABASE_URL` and generate a secret:

```bash
openssl rand -base64 32
```

Put the output in `BETTER_AUTH_SECRET`. Then:

```bash
# install
bun install        # or: npm install / pnpm install

# sync the schema (dev)
bun run db:push    # or: npx prisma db push

# start
bun run dev
```

Open http://localhost:3000 — sign up, then you land on the dashboard.

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | Database connection string |
| `BETTER_AUTH_SECRET` | ✅ | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | ✅ | e.g. `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | ⬜ | Google OAuth |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | ⬜ | GitHub OAuth |

## Scripts

| Command | Action |
| --- | --- |
| `bun run dev` | Start dev server (port 3000) |
| `bun run build` | Production build |
| `bun run start` | Start production server |
| `bun run lint` | Biome check |
| `bun run format` | Biome format --write |
| `bun run fix` | Biome check --write |
| `bun run db:push` | Push schema to the database |
| `bun run db:generate` | Regenerate Prisma Client |
| `bun run db:studio` | Open Prisma Studio |
| `bun run db:seed` | Run `scripts/seed.ts` |

## Structure

```
app/                          # App Router routes
  (marketing)/                # public landing
  (auth)/                     # signin / signup
  (dashboard)/                # protected pages
  api/auth/[...all]           # Better Auth handler
  api/trpc/[trpc]             # tRPC fetch handler
components/ui/                # shadcn/ui
features/auth/                # auth feature (config, client, router, components)
server/trpc/                  # tRPC core (trpc.ts, context.ts, server.ts, routers/_app.ts)
lib/db.ts                     # Prisma client singleton
lib/trpc/                     # tRPC client, provider, server caller
prisma/schema.prisma          # database schema
```

## Conventions

- All DB access goes through the tRPC backend.
- `@/*` maps to the project root.
- Validation uses Zod on tRPC inputs.
- Biome is the single linter/formatter; pre-commit runs `biome check --staged`.
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/husky-readme.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add templates/base/.husky templates/base/scripts templates/base/README.md test/unit/husky-readme.test.ts
git commit -m "feat: add husky hook, seed script, and readme to base template"
```

---

## Task 17: End-to-end verification of the generated app

**Files:**
- Create: `scripts/e2e.ts` (repo script, run via `npm run e2e`)
- Modify: `package.json` (add `"e2e": "npm run build && node scripts/e2e.ts"`)
- Test: manual verification command (not part of vitest suite)

**Interfaces:**
- Consumes: the built CLI (`dist/index.js`).
- Produces: proof that a real generated app typechecks and lints.

- [ ] **Step 1: Write the e2e script**

`scripts/e2e.ts`:
```ts
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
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
  if (pkg.dependencies["@prisma/adapter-better-sqlite3"] === undefined) {
    throw new Error("missing adapter");
  }

  run("bun install", app);
  run("bunx prisma generate", app);
  run("bunx tsc --noEmit", app);
  run("bunx biome check", app);

  console.log("\nE2E passed: generated app installs, generates Prisma Client, typechecks, and lints.");
} finally {
  if (process.env.KEEP_E2E) {
    console.log(`E2E output kept at: ${app}`);
  } else {
    rmSync(cwd, { recursive: true, force: true });
  }
}
```

- [ ] **Step 2: Add the e2e script to package.json**

Modify `package.json` scripts to add:
```json
"e2e": "npm run build && node scripts/e2e.ts"
```

- [ ] **Step 3: Run the full check suite**

Run: `npm run lint`
Run: `npm run typecheck`
Run: `npm test`
Run: `npm run e2e`
Expected: all pass. The e2e step is slow (installs the generated app with bun); if it fails, fix the generated template until the generated app typechecks and lints. Any failure here is a real bug in the template, not a test problem.

- [ ] **Step 4: Commit**

```bash
git add scripts/e2e.ts package.json
git commit -m "test: add end-to-end verification of generated app"
```

---

## Task 18: Final polish — README and publish prep

**Files:**
- Create: `README.md` (repo root, CLI documentation)
- Verify: `package.json` `files`, `bin`, `engines`

**Interfaces:**
- Consumes: everything.
- Produces: documented, publishable package.

- [ ] **Step 1: Write the CLI README**

`README.md`:
```md
# starter-gen

A CLI that scaffolds a production-ready Next.js boilerplate with Better Auth, tRPC,
Prisma (PostgreSQL / MySQL / SQLite / MongoDB), Tailwind CSS v4, Biome, and Husky.

## Usage

```bash
npx starter-gen@latest my-app
cd my-app
cp .env.example .env   # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm run db:push
npm run dev
```

### Options

| Option | Description |
| --- | --- |
| `--db <db>` | `postgresql` (default), `mysql`, `sqlite`, `mongodb` |
| `--providers <list>` | comma-separated: `email`, `google`, `github` (default: `email,google`) |
| `--pm <manager>` | `bun`, `npm`, `pnpm` (default: auto-detect) |
| `--no-install` | skip dependency installation |
| `--force` | overwrite a non-empty directory |
| `--yes` | use all defaults without prompting |
| `--help` / `--version` | help and version |

## Development

```bash
npm install
npm run build     # build dist/
npm test          # unit + integration tests
npm run e2e       # scaffold a real app, install, typecheck, lint
```

## What it generates

See `templates/base/README.md` for the generated app's structure and scripts.
```

- [ ] **Step 2: Verify the built package contents**

Run: `npm run build`
Run: `npm pack --dry-run`
Expected: output includes `dist/index.js` and `templates/` (base + variants), and the bin maps to `dist/index.js`.

- [ ] **Step 3: Final check**

Run: `npm run lint`
Run: `npm run typecheck`
Run: `npm test`
Expected: all green.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: add CLI readme and publish prep"
```

---

## Self-Review Notes (run after writing the plan, before execution)

**Spec coverage:**
- CLI mechanism (embedded template + token render) → Tasks 1–8, 15–16
- Hybrid flags + prompt → Task 3, 8
- Package manager auto-detect → Task 4, 8
- Prisma schema user/session (5 Better Auth models) → Task 15
- mongodb → Prisma 6; SQL → Prisma 7 → Task 6, 15, 17
- Better Auth email/password + OAuth → Task 12, 15 (env placeholders)
- tRPC core (router, procedure, extracted types) → Task 11, 12
- tailwindcss + biome + husky → Task 9, 10, 16
- env.example placeholders → Task 15, 16
- zyvo-style folder structure → Tasks 9–16
- Generated app verification (tsc + biome) → Task 17

**Placeholders:** none — all steps contain concrete file contents or exact commands. shadcn component bodies come from the official CLI/registry (Task 10) rather than being hand-typed in this plan.

**Type consistency:** `scaffold` consumes `GenerateOptions` (Task 3). `dbVariants.files` (Task 6) must match Task 15's on-disk files — the Task 15 test enforces it. `{{dbProvider}}` token (Task 12) is provided by `scaffold` (Task 7). `templatesRoot()` (Task 6) is used by all template tests.

**Version notes for the implementer:** pin to the latest stable within the majors listed in Task 6 (`next@^16`, `better-auth@^1.6`, `@trpc/*@^11`, `prisma@^7.6`/`@^6.19`, `@biomejs/biome@^2`). If a patch version bumps cause breakage during Task 17, adjust only the manifest versions and re-run e2e.
