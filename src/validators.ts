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
