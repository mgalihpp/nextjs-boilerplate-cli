const TOKEN_PATTERN = /\{\{\s*(\w+)\s*\}\}/g;

export function renderTemplate(
  content: string,
  tokens: Record<string, string>,
): string {
  return content.replace(
    TOKEN_PATTERN,
    (match, key: string) => tokens[key] ?? match,
  );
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
]);

export function isTextFile(filename: string): boolean {
  if (
    filename === ".gitignore" ||
    filename === "pre-commit" ||
    filename.endsWith("/pre-commit")
  ) {
    return true;
  }
  const ext = filename.split(".").pop() ?? "";
  return TEXT_EXTENSIONS.has(ext);
}
