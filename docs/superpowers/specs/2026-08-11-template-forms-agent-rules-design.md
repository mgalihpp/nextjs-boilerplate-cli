# Design: Template Forms Upgrade + Agent Rules

Date: 2026-08-11

## Summary

Refactor the three client-side forms in the scaffolded template
(`sign-in-form`, `sign-up-form`, `settings-form`) to use react-hook-form
with zod (shared schemas), shadcn Form components, and `useTransition`
for pending state with a loading spinner. Additionally, add
`AGENTS.md` and `CLAUDE.md` to the template so every generated project
ships with up-to-date Next.js rules and project information.

## Scope

- All three forms in `templates/base/app` are upgraded:
  - `app/(auth)/signin/_components/sign-in-form.tsx`
  - `app/(auth)/signup/_components/sign-up-form.tsx`
  - `app/(dashboard)/settings/_components/settings-form.tsx`
- Shared zod schemas are defined once and used by both the client
  (zodResolver) and the server (tRPC `.input()`).
- New `AGENTS.md` (full content) and `CLAUDE.md` (references `@AGENTS.md`)
  are added under `templates/base/`.

## Dependencies

Add to `sharedDependencies` in `src/template-manifest.ts`:

- `react-hook-form: "^7.85.0"`
- `@hookform/resolvers: "^5.7.1"`

`zod` is already present (`^3.25.0`).

## New Template Files

### `components/ui/form.tsx`

Standard shadcn Form components (`Form`, `FormField`, `FormControl`,
`FormDescription`, `FormLabel`, `FormMessage`, `useFormField`) built on
top of react-hook-form's `Controller` via `@radix-ui/react-slot`. Follows
the shadcn new-york style used elsewhere in `components/ui/`.

### `features/auth/lib/schemas.ts`

Shared zod schemas (single source of truth):

- `signInSchema` — `{ email: z.string().email(), password: z.string().min(8) }`
- `signUpSchema` — `{ name: z.string().min(1).max(100), email: z.string().email(), password: z.string().min(8) }`
- `updateProfileSchema` — `{ name: z.string().min(1).max(100) }`
- `changePasswordSchema` — `{ currentPassword: z.string().min(8), newPassword: z.string().min(8) }`

Types are inferred (`z.infer`) and exported for use in `useForm<...>`.

## Form Refactors

### `sign-in-form.tsx` and `sign-up-form.tsx`

- `useForm<SignInSchema>({ resolver: zodResolver(signInSchema) })`.
- Fields rendered with `<FormField control={form.control} name="..." render={({ field }) => ...}>`, wrapped in `<FormControl>` with `<FormMessage>` below each input.
- Submit via `form.handleSubmit(onSubmit)`.
- `onSubmit` calls `authClient.signIn.email` / `authClient.signUp.email`.
- Pending state from `useTransition`: `const [isPending, startTransition] = useTransition()`; the async auth call runs inside `startTransition`.
- Submit button: `disabled={isPending}` and shows `<Loader2 className="animate-spin" />` + label while pending (replaces the current "Signing in…" / "Creating account…" text).
- Server-side errors (e.g. wrong credentials) set via `form.setError("root", ...)` and rendered above the button.

### `settings-form.tsx`

- Two separate `useForm` instances: profile (`updateProfileSchema`) and password (`changePasswordSchema`).
- Existing `useQuery`/`useMutation` (tRPC) wiring is preserved; mutations are triggered inside `startTransition` for pending state.
- Buttons disabled with `<Loader2 className="animate-spin" />` spinner while pending.

## Agent Rules Files

### `templates/base/AGENTS.md`

Full content covering:

- Stack summary: Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/ui (new-york), Prisma (per db variant), better-auth, tRPC v11 + React Query.
- Project structure (app/, features/, server/trpc/, components/ui/, lib/).
- Next.js latest rules: RSC ("use client" only when needed), Server Actions vs tRPC mutations, Client Component pitfalls, Data Fetching, lint via `biome check`, format via `biome format`.
- Conventions: `@/` path alias, kebab-case file names, `_components`/`_components` folder naming.

### `templates/base/CLAUDE.md`

Contains only the line `@AGENTS.md` (Claude Code reference convention).

## Rendering

`isTextFile` already includes the `md` extension, and token replacement
handles `{{projectName}}` etc., so AGENTS.md can reference the generated
project's name without changes to `render.ts` or `scaffold.ts`.

## Error Handling

- Client: zod validation messages via `<FormMessage>`.
- Server: tRPC / better-auth errors surfaced via `form.setError("root")`.
- No changes to server error behavior.

## Verification

- Existing CLI unit tests stay green (16 files / 68 tests) — template file
  contents change but the scaffolding contract does not.
- Smoke test: `node dist/index.js demo --yes --no-install`, then verify:
  - AGENTS.md and CLAUDE.md exist in the generated project.
  - New deps (`react-hook-form`, `@hookform/resolvers`) are in generated `package.json`.
  - Form files compile / import graph is consistent.
- `npm run build`, typecheck, and lint remain clean.

## Out of Scope

- Adding confirm-password fields to signup.
- Server Actions migration (template uses tRPC mutations).
- Changes to the CLI scaffolding logic itself.
