import { execSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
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
  const devDependencies = {
    ...sharedDevDependencies,
    ...variant.devDependencies,
  };
  const pkg = JSON.parse(await readFile(join(target, "package.json"), "utf8"));
  pkg.name = options.projectName;
  pkg.dependencies = dependencies;
  pkg.devDependencies = devDependencies;
  await writeFile(
    join(target, "package.json"),
    `${JSON.stringify(pkg, null, 2)}\n`,
  );
}

async function appendAuthEnv(
  target: string,
  providers: GenerateOptions["providers"],
) {
  const envPath = join(target, ".env.example");
  const lines: string[] = providers.flatMap((p) => authEnvEntries[p]);
  if (lines.length > 0) {
    const env = await readFile(envPath, "utf8");
    await writeFile(
      envPath,
      `${env}\n# OAuth providers (fill only what you use)\n${lines.join("\n")}\n`,
    );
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

export async function scaffold(
  options: GenerateOptions,
  baseDir = process.cwd(),
  templatesOverride?: string,
): Promise<void> {
  const { projectName, db, providers, pm, install, force } = options;
  validateProjectName(projectName);

  const target = resolve(baseDir, projectName);
  assertTargetAvailable(target, force);

  const root = templatesOverride ?? templatesRoot();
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
    console.log("Next steps:");
    console.log(`  cd ${projectName}`);
    console.log(
      "  cp .env.example .env  # then fill in DATABASE_URL and BETTER_AUTH_SECRET",
    );
    const runCmd = pm ? getInstallCommand(pm).run : "npm run";
    console.log(`  ${runCmd} db:generate`);
    console.log(`  ${runCmd} db:push`);
    console.log(`  ${runCmd} dev`);
  } catch (err) {
    await rm(target, { recursive: true, force: true });
    throw err;
  }
}
