# starter-gen — Desain

**Tanggal:** 2026-08-11
**Status:** Disetujui oleh user

## Ringkasan

`starter-gen` adalah CLI TypeScript yang menerima nama proyek sebagai argumen dan
menggenerate boilerplate Next.js lengkap: App Router, Prisma ORM (user + session),
Better Auth (email/password + provider OAuth), tRPC (router, procedure, tipe yang
diekstrak), Tailwind v4, Biome, dan Husky. Struktur folder mengikuti
https://github.com/mgalihpp/zyvo (feature-first, `@/*` → root, tanpa folder `src`).

## Keputusan yang Sudah Disepakati

1. **Mekanisme scaffolding:** template tertanam di dalam package CLI, disalin lalu
   dirender dengan placeholder. CLI mandiri, tidak butuh network saat generate.
2. **Model interaksi:** hybrid — flag eksplisit menang; opsi yang kosong memunculkan
   prompt interaktif (`@clack/prompts`); terminal non-interaktif (CI) dengan opsi
   kosong → error.
3. **Package manager:** auto-detect (bun/npm/pnpm) dengan override flag `--pm`.
4. **Provider auth:** email/password selalu aktif; Google/GitHub sebagai opsi.
5. **Cakupan "lengkap seperti zyvo":** skeleton aplikasi lengkap (route group,
   features/auth, server/trpc, lib/db, landing + signin/signup + dashboard layout +
   settings + profil). Tanpa fitur domain zyvo (billing, CV builder, AI, job-tracker).
6. **Pendekatan template:** template dasar + overlay varian per database.

## Arsitektur CLI `starter-gen`

- Node 20+, TypeScript, build dengan `tsup` (menghasilkan `dist/index.js` sebagai bin).
- Dependency runtime CLI: `@clack/prompts`, `picocolors`, `zod`.

```
cli-tool-boilerplate/
├── package.json            # name: starter-gen, bin: {"starter-gen": "dist/index.js"}
├── tsconfig.json
├── tsup.config.ts
├── src/
│   ├── index.ts            # entry: parse args + dispatch
│   ├── cli.ts              # defenisi flag & prompt interaktif (@clack/prompts)
│   ├── options.ts          # gabungkan flag + prompt → GenerateOptions (zod)
│   ├── scaffold.ts         # pipeline utama: copy → render → cleanup
│   ├── render.ts           # substitusi token di file teks
│   ├── package-manager.ts  # auto-detect (bun.lock/npm/pnpm), fallback
│   ├── validators.ts       # validasi nama proyek, dsb.
│   └── template-manifest.ts# peta varian DB → file yang ditimpa
└── templates/
    ├── base/               # seluruh app Next.js
    └── variants/
        ├── postgresql/
        ├── mysql/
        ├── sqlite/
        └── mongodb/
```

### Perintah

```
starter-gen <nama-proyek> [options]
```

- `--db <postgresql|mysql|sqlite|mongodb>` — default `postgresql`
- `--providers <email,google,github>` — default `email,google`
- `--pm <bun|npm|pnpm>` — default auto-detect
- `--no-install` — jangan jalankan install
- `--force` — timpa direktori yang sudah ada
- `--yes` — pakai semua default, tanpa prompt

Aturan hybrid: flag eksplisit menang; opsi kosong + terminal interaktif → prompt;
opsi kosong + non-interaktif → error dengan pesan jelas.

## Mesin Render & Pipeline

### Token

Hanya substitusi token teks polos: `{{projectName}}`, `{{prismaVersion}}`,
`{{prismaClientVersion}}`. Tidak ada logika kondisional di dalam file teks — semua
variasi diselesaikan di level file/dependency.

### Pipeline `scaffold.ts`

1. Validasi nama proyek (`^[a-z0-9][a-z0-9-_]*$`, bukan reserved, cek direktori
   sudah ada → error kecuali `--force`).
2. Salin `templates/base/` → `<target>/` (rekursif, lewati file yang ditandai di
   manifest).
3. Salin file varian DB terpilih → timpa file base. Varian tiap DB di
   `template-manifest.ts`: `schemaFile`, `envFile`, `dependencies`,
   `devDependencies`, `prismaMajor`.
4. Substitusi `{{token}}` di semua file teks (`.ts, .tsx, .json, .prisma, .example,
   .md, .toml, .mjs, .config`).
5. Susun `package.json` final: deps bersama + deps varian DB + deps provider OAuth
   terpilih + versi Prisma sesuai major.
6. Tulis `.env.example` varian + blok `GOOGLE_*`/`GITHUB_*` jika provider dipilih.
7. Inisialisasi git (jika target bukan di dalam repo) + setup `.husky/pre-commit`
   (`biome check --staged`) + chmod hook.
8. Install dependency sesuai package manager (`--no-install` melewatinya).
9. Output "langkah berikutnya" (copy .env, `prisma generate`, `prisma db push`,
   lalu `dev` sesuai package manager terpilih).

### Basis Prisma

- mongodb → `prisma@6` + `@prisma/client@6`.
- postgresql/mysql/sqlite → `prisma@7` + `@prisma/client@7`.

### Error handling

Jika salin/render gagal → bersihkan target yang sudah ditulis sebagian lalu exit
non-zero dengan pesan. Setiap langkah diberi log (spinner `@clack`).

### Testing CLI

- Unit: `validators`, `render`, `options`, `template-manifest`.
- Integration: generate ke direktori temp → assert tree file, isi `schema.prisma`
  sesuai DB, `package.json` deps benar, `env.example` punya `BETTER_AUTH_SECRET` +
  URL DB; jalankan `tsc --noEmit` + `biome check` di output. Tidak menjalankan
  install di test.

## Struktur Boilerplate yang Dihasilkan

Ikut pola zyvo (feature-first + `@/*` → root, tanpa folder `src`).

```
<project>/
├── app/
│   ├── (marketing)/
│   │   ├── layout.tsx           # navbar + footer
│   │   └── page.tsx             # landing sederhana (hero + CTA link signin)
│   ├── (auth)/
│   │   ├── layout.tsx           # centering card
│   │   ├── signin/
│   │   │   ├── _components/sign-in-form.tsx
│   │   │   └── page.tsx
│   │   └── signup/
│   │       ├── _components/sign-up-form.tsx
│   │       └── page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx           # sidebar layout + guard session
│   │   ├── dashboard/page.tsx   # hello + data user dari tRPC
│   │   └── settings/page.tsx    # contoh form (profil + ganti password)
│   ├── api/
│   │   ├── auth/[...all]/route.ts      # Better Auth handler
│   │   └── trpc/[trpc]/route.ts        # tRPC fetch handler
│   ├── layout.tsx               # TRPCReactProvider + fonts
│   └── globals.css
├── components/
│   ├── ui/                      # shadcn: button, card, input, label, avatar,
│   │                            #   dropdown-menu, separator, skeleton, sidebar
│   ├── app-sidebar.tsx
│   ├── brand-logo.tsx
│   └── theme-provider.tsx
├── features/
│   └── auth/
│       ├── lib/
│       │   ├── auth.ts          # betterAuth({ database: prismaAdapter(prisma), ... })
│       │   ├── auth-client.ts   # createAuthClient (browser)
│       │   └── auth-routes.ts   # helper daftar route proteksi
│       ├── server/auth-router.ts# router tRPC: me, updateProfile, changePassword
│       └── components/
│           ├── sign-out-button.tsx
│           └── user-nav.tsx
├── hooks/
│   └── use-mobile.ts
├── lib/
│   ├── db.ts                    # PrismaClient singleton (globalThis)
│   ├── utils.ts                 # cn() + tailwind-merge
│   └── trpc/
│       ├── client.ts            # createTRPCReact<AppRouter>()
│       ├── provider.tsx         # TRPCReactProvider (httpBatchLink, headers())
│       └── server.ts            # server caller untuk Server Components
├── prisma/
│   └── schema.prisma            # varian per DB
├── public/
├── scripts/
│   └── seed.ts                  # contoh seed admin user
├── server/
│   └── trpc/
│       ├── trpc.ts              # initTRPC + context
│       ├── context.ts           # headers + session (getSession dari auth)
│       ├── server.ts            # appRouter + createCallerFactory
│       └── routers/_app.ts      # merge auth-router
├── .husky/pre-commit            # biome check --staged
├── .env.example
├── .gitignore
├── biome.json                   # formatter+linter, "fix" script
├── components.json              # shadcn config
├── next.config.ts
├── postcss.config.mjs
├── tsconfig.json                # paths @/* → ./*
├── package.json
└── README.md                    # setup + env vars + perintah
```

### Alur data

Semua akses DB lewat tRPC (`auth-router`). Context tRPC memuat session via
`auth.api.getSession({ headers })`, dan `protectedProcedure` memastikan user
terautentikasi. Untuk MongoDB, tidak ada relasi formal antara user/session
(mengikuti pola zyvo), id Better Auth dipakai apa adanya.

## Schema Prisma, Better Auth, dan tRPC

### Schema Prisma (varian per DB)

5 model Better Auth — `User`, `Session`, `Account`, `Verification`, `TwoFactor` —
mengikuti snapshot resmi Better Auth.

- SQL (postgresql/mysql/sqlite): `id String @id` (Postgres `@default(uuid())`),
  relasi kaskade normal.
- MongoDB: `provider = "mongodb"`, semua `id String @id @map("_id")`,
  `@@map("user"/"session"/...)` untuk nama koleksi, `prisma@6`.

### Better Auth

- `features/auth/lib/auth.ts`:
  `betterAuth({ database: prismaAdapter(prisma, { provider: "<db>" }),
  emailAndPassword: { enabled: true }, socialProviders: { google: {...},
  github?: {...} } })` — Google/GitHub ditambahkan hanya jika dipilih.
- `app/api/auth/[...all]/route.ts`:
  `export const { GET, POST } = toNextJsHandler(auth)`.
- Client browser: `createAuthClient()` + hook `useSession`.
- `.env.example`: `DATABASE_URL` (format per DB: `postgresql://...`, `mysql://...`,
  `file:./dev.db`, `mongodb+srv://...`), `BETTER_AUTH_SECRET="openssl rand -base64 32"`,
  `BETTER_AUTH_URL="http://localhost:3000"`, plus `GOOGLE_CLIENT_ID`/
  `GOOGLE_CLIENT_SECRET` (dan `GITHUB_*` jika dipilih).

### tRPC (v11)

- `server/trpc/trpc.ts`: `createTRPCRouter`, `createCallerFactory`,
  `publicProcedure`, `protectedProcedure` (baca session dari context, throw
  `UNAUTHORIZED`).
- `server/trpc/context.ts`: `createTRPCContext({ headers })` → `{ db, headers,
  session }` via `auth.api.getSession`.
- `server/trpc/server.ts`: `appRouter.createCaller(createTRPCContext)` untuk Server
  Components.
- `server/trpc/routers/_app.ts`: gabungan router; `export type AppRouter =
  typeof appRouter`.
- `lib/trpc/client.ts` + `lib/trpc/provider.tsx`: `createTRPCReact<AppRouter>()`,
  `httpBatchLink` ke `/api/trpc` dengan `headers()`.
- `features/auth/server/auth-router.ts`: prosedur inti — `me` (query),
  `updateProfile` (mutation, protected), `changePassword` (mutation, protected).

### Versi

Next.js 16 (App Router + Turbopack), React 19, Tailwind v4 + shadcn/ui, tRPC v11,
Better Auth v1.6.x, Zod, Prisma sesuai DB. Lockfile dihasilkan oleh install, tidak
di-embed di template.

## Konvensi Generated App

- `@/*` path alias → root proyek (tanpa `src/`).
- Semua akses DB lewat tRPC — tidak ada query Prisma langsung dari komponen.
- Validasi pakai Zod di tRPC input (single source of truth).
- Tailwind v4 (`@import "tailwindcss"` + `@theme`), bukan config v3.
- Biome sebagai lint+format (`biome check`), script `format`, `lint`, `fix`;
  pre-commit husky menjalankan `biome check --staged`.
- Kode produksi tanpa komentar non-fungsional.

## Distribusi CLI

- Diterbitkan sebagai package `starter-gen` ke npm. Template dikirim sebagai folder
  di dalam package — `files: ["dist", "templates"]`.
- Path template di-resolve relatif ke `__dirname` saat runtime → konsisten di ESM.
- `engines: node >=20`, bin `starter-gen`.

## Deliverables

1. Package CLI `starter-gen` (TypeScript, `tsup` build) dengan hybrid flag+prompt.
2. Template `base/` + varian DB (`postgresql`, `mysql`, `sqlite`, `mongodb`).
3. Test unit + integration untuk pipeline generate.
4. README CLI + README yang dihasilkan boilerplate.
5. Spesifikasi + rencana implementasi di `docs/superpowers/`.

## Kriteria Verifikasi

`starter-gen my-app` menghasilkan proyek yang `tsc --noEmit` dan `biome check`
lolos, dan (setelah `prisma generate` + `db push`) bisa `bun dev` dengan halaman
signin/signup + dashboard berfungsi.
