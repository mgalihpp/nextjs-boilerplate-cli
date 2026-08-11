import { cancel, isCancel, multiselect, select, text } from "@clack/prompts";
import type { MissingField, ParsedArgs } from "./options";

export async function runPrompts(missing: MissingField[]): Promise<ParsedArgs> {
  const out: ParsedArgs = {};

  if (missing.includes("projectName")) {
    const value = await text({
      message: "Project name?",
      placeholder: "my-app",
    });
    if (isCancel(value) || typeof value !== "string")
      cancel("Operation cancelled.");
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
