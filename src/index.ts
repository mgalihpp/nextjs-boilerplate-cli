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
        pc.red(
          `Missing required options in non-interactive mode: ${missing.join(", ")}.`,
        ),
      );
      console.error(
        pc.red(
          "Run with --help to see available options, or use --yes for defaults.",
        ),
      );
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

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  process.exitCode = await main(process.argv.slice(2));
}
