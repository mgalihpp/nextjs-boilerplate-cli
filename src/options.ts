import { z } from "zod";

export const DB_PROVIDERS = [
  "postgresql",
  "mysql",
  "sqlite",
  "mongodb",
] as const;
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
    else if (arg.startsWith("--providers="))
      out.providers = arg.slice("--providers=".length);
    else if (arg === "--providers") out.providers = argv[++i];
    else if (arg.startsWith("--pm=")) out.pm = arg.slice("--pm=".length);
    else if (arg === "--pm") out.pm = argv[++i];
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  if (positional.length > 1) {
    throw new Error(
      `Expected at most one project name, got: ${positional.join(", ")}`,
    );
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
  const providersRaw = args.providers
    ? args.providers.split(",").map((p) => p.trim())
    : undefined;
  const pm = args.pm as PackageManager | undefined;

  if (!projectName && args.yes) {
    throw new Error(
      "Project name is required: starter-gen <project-name> [options]",
    );
  }

  if (!args.yes) {
    if (!projectName) missing.push("projectName");
    if (!db) missing.push("db");
    if (!providersRaw) missing.push("providers");
    if (!pm) missing.push("pm");
  }

  const providers: AuthProvider[] = providersRaw
    ? (Array.from(new Set(["email", ...providersRaw])) as AuthProvider[])
    : DEFAULT_PROVIDERS;

  const options: GenerateOptions = {
    projectName,
    db: db ?? DEFAULT_DB,
    providers,
    pm,
    install: !args.noInstall,
    force: args.force ?? false,
  };

  if (db !== undefined) generateOptionsSchema.shape.db.parse(db);
  if (providersRaw !== undefined)
    generateOptionsSchema.shape.providers.parse(providers);
  if (pm !== undefined) generateOptionsSchema.shape.pm.parse(pm);

  return { options, missing };
}
