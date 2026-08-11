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
