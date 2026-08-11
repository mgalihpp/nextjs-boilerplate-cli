# Template Forms Upgrade + Agent Rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the three template forms to react-hook-form + shared zod schemas + useTransition spinner, and ship AGENTS.md/CLAUDE.md in every generated project.

**Architecture:** Shared zod schemas in `features/auth/lib/schemas.ts` are the single source of truth used by both the client (zodResolver) and the server (tRPC `.input()`). Each form owns its `useForm` instance and drives pending state from `useTransition`. The shadcn `form.tsx` UI wrapper (adapted to the template's unified `radix-ui` package) wires RHF `Controller` to the existing shadcn inputs.

**Tech Stack:** react-hook-form ^7.85.0, @hookform/resolvers ^5.7.1, zod ^3.25.0, radix-ui (unified), lucide-react Loader2.

## Global Constraints

- Deps added exactly as: `react-hook-form: "^7.85.0"`, `@hookform/resolvers: "^5.7.1"` in `src/template-manifest.ts` `sharedDependencies`.
- Form components import from `radix-ui` (unified package), NOT `@radix-ui/react-label` / `@radix-ui/react-slot` — must match template convention in `components/ui/label.tsx`.
- All shadcn components use `data-slot` attributes and the new-york style (`cn()` from `@/lib/utils`).
- Template file extensions: `.md` is already in `isTextFile`; tokens like `{{projectName}}` render inside AGENTS.md.
- Existing tests must stay green (16 files / 68 tests). Do not change scaffolding logic (`src/scaffold.ts`, `src/render.ts`).
- Lint via `biome check`, format via `biome format --write`. Typecheck: `tsc --noEmit`.

---

### Task 1: Add form libraries to template manifest

**Files:**
- Modify: `src/template-manifest.ts:86`
- Test: `test/unit/template-manifest.test.ts`

**Interfaces:**
- Produces: `sharedDependencies` now contains `react-hook-form` and `@hookform/resolvers`, consumed by Task 2+ via `composePackageJson`.

- [ ] **Step 1: Write the failing test**

Add to `test/unit/template-manifest.test.ts` in the `sharedDependencies` describe block:

```ts
it("includes react-hook-form and @hookform/resolvers", () => {
  expect(sharedDependencies).toMatchObject({
    "react-hook-form": expect.stringMatching(/^\^7/),
    "@hookform/resolvers": expect.stringMatching(/^\^5/),
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/template-manifest.test.ts`
Expected: FAIL — `react-hook-form` not in `sharedDependencies`.

- [ ] **Step 3: Add the deps**

In `src/template-manifest.ts:86`, after `zod: "^3.25.0",`:

```ts
  "react-hook-form": "^7.85.0",
  "@hookform/resolvers": "^5.7.1",
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/template-manifest.test.ts`
Expected: PASS.

- [ ] **Step 5: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 6: Commit**

```bash
git add src/template-manifest.ts test/unit/template-manifest.test.ts
git commit -m "feat: add react-hook-form and zod resolver to template deps"
```

---

### Task 2: Add shadcn Form UI components to template

**Files:**
- Create: `templates/base/components/ui/form.tsx`
- Test: `test/unit/shadcn.test.ts`

**Interfaces:**
- Produces: exports `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormDescription`, `FormMessage`, `useFormField` — consumed by Tasks 4-6.
- Consumes: `cn` from `@/lib/utils`, `Controller`/`FormProvider`/`useFormContext` from `react-hook-form`, `Slot` and `Label` primitives from `radix-ui`.

Note: the template's `components/ui/label.tsx` does NOT forward refs, so `FormLabel` must render `LabelPrimitive.Root` directly (like `label.tsx` does) instead of the `Label` wrapper.

- [ ] **Step 1: Write the failing test**

In `test/unit/shadcn.test.ts`, add `"form.tsx"` to the required ui primitives array:

```ts
      "tooltip.tsx",
      "sidebar.tsx",
      "form.tsx",
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/shadcn.test.ts`
Expected: FAIL — `form.tsx` missing.

- [ ] **Step 3: Create the form component**

Create `templates/base/components/ui/form.tsx`:

```tsx
"use client";

import * as React from "react";
import { Label as LabelPrimitive, Slot } from "radix-ui";
import {
  Controller,
  FormProvider,
  useFormContext,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

const Form = FormProvider;

type FormFieldContextValue<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
  name: TName;
};

const FormFieldContext = React.createContext<FormFieldContextValue | null>(null);

const FormField = <
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  ...props
}: ControllerProps<TFieldValues, TName>) => {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  );
};

const useFormField = () => {
  const fieldContext = React.useContext(FormFieldContext);
  const itemContext = React.useContext(FormItemContext);
  const { getFieldState, formState } = useFormContext();

  if (!fieldContext) {
    throw new Error("useFormField should be used within <FormField>");
  }

  if (!itemContext) {
    throw new Error("useFormField should be used within <FormItem>");
  }

  const fieldState = getFieldState(fieldContext.name, formState);

  const { id } = itemContext;

  return {
    id,
    name: fieldContext.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...fieldState,
  };
};

type FormItemContextValue = {
  id: string;
};

const FormItemContext = React.createContext<FormItemContextValue | null>(null);

const FormItem = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  const id = React.useId();

  return (
    <FormItemContext.Provider value={{ id }}>
      <div
        ref={ref}
        data-slot="form-item"
        className={cn("space-y-2", className)}
        {...props}
      />
    </FormItemContext.Provider>
  );
});
FormItem.displayName = "FormItem";

const FormLabel = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => {
  const { error, formItemId } = useFormField();

  return (
    <LabelPrimitive.Root
      ref={ref}
      data-slot="form-label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        error && "text-destructive",
        className,
      )}
      htmlFor={formItemId}
      {...props}
    />
  );
});
FormLabel.displayName = "FormLabel";

const FormControl = React.forwardRef<
  React.ElementRef<typeof Slot.Root>,
  React.ComponentPropsWithoutRef<typeof Slot.Root>
>(({ ...props }, ref) => {
  const { error, formItemId, formDescriptionId, formMessageId } =
    useFormField();

  return (
    <Slot.Root
      ref={ref}
      data-slot="form-control"
      id={formItemId}
      aria-describedby={
        !error
          ? `${formDescriptionId}`
          : `${formDescriptionId} ${formMessageId}`
      }
      aria-invalid={!!error}
      {...props}
    />
  );
});
FormControl.displayName = "FormControl";

const FormDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => {
  const { formDescriptionId } = useFormField();

  return (
    <p
      ref={ref}
      id={formDescriptionId}
      data-slot="form-description"
      className={cn("text-[0.8rem] text-muted-foreground", className)}
      {...props}
    />
  );
});
FormDescription.displayName = "FormDescription";

const FormMessage = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, ...props }, ref) => {
  const { error, formMessageId } = useFormField();
  const body = error ? String(error?.message ?? "") : children;

  if (!body) {
    return null;
  }

  return (
    <p
      ref={ref}
      id={formMessageId}
      data-slot="form-message"
      className={cn("text-[0.8rem] font-medium text-destructive", className)}
      {...props}
    >
      {body}
    </p>
  );
});
FormMessage.displayName = "FormMessage";

export {
  useFormField,
  Form,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
  FormField,
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/unit/shadcn.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint and format the new file**

Run: `npx biome check --write templates/base/components/ui/form.tsx`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add templates/base/components/ui/form.tsx test/unit/shadcn.test.ts
git commit -m "feat: add shadcn form components to base template"
```

---

### Task 3: Add shared zod schemas and wire tRPC router

**Files:**
- Create: `templates/base/features/auth/lib/schemas.ts`
- Modify: `templates/base/features/auth/server/auth-router.ts:15-39`
- Test: `test/unit/auth-template.test.ts`

**Interfaces:**
- Produces: exports `signInSchema`, `signUpSchema`, `updateProfileSchema`, `changePasswordSchema` and inferred types `SignInInput`, `SignUpInput`, `UpdateProfileInput`, `ChangePasswordInput` — consumed by Tasks 4-6 and by `auth-router.ts`.
- Consumes: `z` from `zod` only.

- [ ] **Step 1: Write the failing test**

Add to `test/unit/auth-template.test.ts`:

```ts
it("auth lib has shared zod schemas", () => {
  const schemas = readFileSync(
    join(base, "features/auth/lib/schemas.ts"),
    "utf8",
  );
  expect(schemas).toContain("signInSchema");
  expect(schemas).toContain("signUpSchema");
  expect(schemas).toContain("updateProfileSchema");
  expect(schemas).toContain("changePasswordSchema");
});
it("auth router imports schemas instead of inline zod", () => {
  const router = readFileSync(
    join(base, "features/auth/server/auth-router.ts"),
    "utf8",
  );
  expect(router).toContain('../lib/schemas"');
  expect(router).not.toContain("z.object");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: FAIL — schemas.ts missing; router still uses `z.object`.

- [ ] **Step 3: Create the schemas file**

Create `templates/base/features/auth/lib/schemas.ts`:

```ts
import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const signUpSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(8),
});

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
```

- [ ] **Step 4: Update auth-router.ts to use the shared schemas**

Replace the `import { z } from "zod";` and the four inline `z.object(...)` inputs in `templates/base/features/auth/server/auth-router.ts`:

```ts
import {
  changePasswordSchema,
  updateProfileSchema,
} from "../lib/schemas";
import { auth } from "../lib/auth";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "@/server/trpc/trpc";

export const authRouter = createTRPCRouter({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.session?.user) return null;
    return { user: ctx.session.user };
  }),

  updateProfile: protectedProcedure
    .input(updateProfileSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: ctx.user.id },
        data: { name: input.name },
      });
    }),

  changePassword: protectedProcedure
    .input(changePasswordSchema)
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

Note: the full file should no longer import `z` at all.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: PASS.

- [ ] **Step 6: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add templates/base/features/auth/lib/schemas.ts templates/base/features/auth/server/auth-router.ts test/unit/auth-template.test.ts
git commit -m "feat: add shared zod schemas and use them in auth router"
```

---

### Task 4: Refactor sign-in form to RHF + zod + useTransition

**Files:**
- Modify: `templates/base/app/(auth)/signin/_components/sign-in-form.tsx`
- Test: `test/unit/auth-template.test.ts`

**Interfaces:**
- Consumes: `signInSchema`, `SignInInput` from `@/features/auth/lib/schemas`; `zodResolver` from `@hookform/resolvers/zod`; `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage` from `@/components/ui/form`; `Loader2` from `lucide-react`.

- [ ] **Step 1: Write the failing test**

Add to `test/unit/auth-template.test.ts`:

```ts
it("sign-in form uses react-hook-form and zod resolver", () => {
  const form = readFileSync(
    join(base, "app/(auth)/signin/_components/sign-in-form.tsx"),
    "utf8",
  );
  expect(form).toContain("react-hook-form");
  expect(form).toContain("zodResolver");
  expect(form).toContain("useTransition");
  expect(form).toContain("Loader2");
  expect(form).toContain("FormField");
  expect(form).not.toContain("useState");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: FAIL.

- [ ] **Step 3: Rewrite sign-in-form.tsx**

Replace the entire contents of `templates/base/app/(auth)/signin/_components/sign-in-form.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { authClient } from "@/features/auth/lib/auth-client";
import { signInSchema, type SignInInput } from "@/features/auth/lib/schemas";

export function SignInForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  function onSubmit(data: SignInInput) {
    startTransition(async () => {
      const { error: authError } = await authClient.signIn.email(data);
      if (authError) {
        form.setError("root", {
          message: authError.message ?? "Something went wrong",
        });
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Sign in to your account</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {form.formState.errors.root ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.root.message}
              </p>
            ) : null}
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint and format the file**

Run: `npx biome check --write "templates/base/app/(auth)/signin/_components/sign-in-form.tsx"`
Expected: clean.

- [ ] **Step 6: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add "templates/base/app/(auth)/signin/_components/sign-in-form.tsx" test/unit/auth-template.test.ts
git commit -m "feat: refactor sign-in form to react-hook-form with zod and useTransition"
```

---

### Task 5: Refactor sign-up form to RHF + zod + useTransition

**Files:**
- Modify: `templates/base/app/(auth)/signup/_components/sign-up-form.tsx`
- Test: `test/unit/auth-template.test.ts`

**Interfaces:**
- Consumes: `signUpSchema`, `SignUpInput` from `@/features/auth/lib/schemas`; same shadcn Form imports as Task 4.

- [ ] **Step 1: Write the failing test**

Add to `test/unit/auth-template.test.ts`:

```ts
it("sign-up form uses react-hook-form and zod resolver", () => {
  const form = readFileSync(
    join(base, "app/(auth)/signup/_components/sign-up-form.tsx"),
    "utf8",
  );
  expect(form).toContain("zodResolver");
  expect(form).toContain("useTransition");
  expect(form).toContain("Loader2");
  expect(form).toContain("FormField");
  expect(form).not.toContain("useState");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: FAIL.

- [ ] **Step 3: Rewrite sign-up-form.tsx**

Replace the entire contents of `templates/base/app/(auth)/signup/_components/sign-up-form.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { authClient } from "@/features/auth/lib/auth-client";
import { signUpSchema, type SignUpInput } from "@/features/auth/lib/schemas";

export function SignUpForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  function onSubmit(data: SignUpInput) {
    startTransition(async () => {
      const { error: authError } = await authClient.signUp.email(data);
      if (authError) {
        form.setError("root", {
          message: authError.message ?? "Something went wrong",
        });
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign up</CardTitle>
        <CardDescription>Create a new account</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="you@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {form.formState.errors.root ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.root.message}
              </p>
            ) : null}
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Creating account…
                </>
              ) : (
                "Create account"
              )}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run test/unit/auth-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint and format the file**

Run: `npx biome check --write "templates/base/app/(auth)/signup/_components/sign-up-form.tsx"`
Expected: clean.

- [ ] **Step 6: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add "templates/base/app/(auth)/signup/_components/sign-up-form.tsx" test/unit/auth-template.test.ts
git commit -m "feat: refactor sign-up form to react-hook-form with zod and useTransition"
```

---

### Task 6: Refactor settings form to RHF + zod + useTransition

**Files:**
- Modify: `templates/base/app/(dashboard)/settings/_components/settings-form.tsx`
- Test: `test/unit/dashboard-template.test.ts`

**Interfaces:**
- Consumes: `updateProfileSchema`, `changePasswordSchema`, `UpdateProfileInput`, `ChangePasswordInput` from `@/features/auth/lib/schemas`; shadcn Form imports; `Loader2`.

- [ ] **Step 1: Write the failing test**

Update the existing `"settings form uses tRPC mutations"` test in `test/unit/dashboard-template.test.ts`:

```ts
it("settings form uses react-hook-form with shared schemas", () => {
  const form = readFileSync(
    join(base, "app/(dashboard)/settings/_components/settings-form.tsx"),
    "utf8",
  );
  expect(form).toContain("updateProfileSchema");
  expect(form).toContain("changePasswordSchema");
  expect(form).toContain("useTransition");
  expect(form).toContain("Loader2");
  expect(form).toContain("updateProfile");
  expect(form).toContain("changePassword");
  expect(form).not.toContain("useState");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/dashboard-template.test.ts`
Expected: FAIL.

- [ ] **Step 3: Rewrite settings-form.tsx**

Replace the entire contents of `templates/base/app/(dashboard)/settings/_components/settings-form.tsx`:

```tsx
"use client";

import { useEffect, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/trpc/client";
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "@/features/auth/lib/schemas";

export function SettingsForm() {
  const utils = api.useUtils();
  const { data: me } = api.auth.me.useQuery();

  const updateProfile = api.auth.updateProfile.useMutation({
    onSuccess: () => utils.auth.me.invalidate(),
  });
  const changePassword = api.auth.changePassword.useMutation();

  const [isPendingProfile, startProfile] = useTransition();
  const [isPendingPassword, startPassword] = useTransition();

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: "" },
  });
  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  useEffect(() => {
    if (me?.user.name) profileForm.setValue("name", me.user.name);
  }, [me?.user.name, profileForm]);

  function onUpdateProfile(data: UpdateProfileInput) {
    startProfile(() => updateProfile.mutate(data));
  }

  function onChangePassword(data: ChangePasswordInput) {
    startPassword(() => changePassword.mutate(data));
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Update your display name.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Form {...profileForm}>
            <form onSubmit={profileForm.handleSubmit(onUpdateProfile)}>
              <FormField
                control={profileForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                disabled={isPendingProfile}
                className="mt-4"
              >
                {isPendingProfile ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save"
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Change your account password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Form {...passwordForm}>
            <form onSubmit={passwordForm.handleSubmit(onChangePassword)}>
              <FormField
                control={passwordForm.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current password</FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                disabled={isPendingPassword}
                className="mt-4"
              >
                {isPendingPassword ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Changing…
                  </>
                ) : (
                  "Change password"
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run test/unit/dashboard-template.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint and format the file**

Run: `npx biome check --write "templates/base/app/(dashboard)/settings/_components/settings-form.tsx"`
Expected: clean.

- [ ] **Step 6: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add "templates/base/app/(dashboard)/settings/_components/settings-form.tsx" test/unit/dashboard-template.test.ts
git commit -m "feat: refactor settings form to react-hook-form with shared schemas"
```

---

### Task 7: Add AGENTS.md and CLAUDE.md to template

**Files:**
- Create: `templates/base/AGENTS.md`
- Create: `templates/base/CLAUDE.md`
- Create: `test/unit/agent-rules.test.ts`

**Interfaces:**
- Produces: `templates/base/AGENTS.md` and `templates/base/CLAUDE.md`, copied verbatim into every generated project by `scaffold.ts` `copyDir` (no code changes needed).

- [ ] **Step 1: Write the failing test**

Create `test/unit/agent-rules.test.ts`:

```ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { templatesRoot } from "../../src/template-manifest";

const base = join(templatesRoot(), "base");

describe("agent rules files", () => {
  it("AGENTS.md and CLAUDE.md exist", () => {
    expect(existsSync(join(base, "AGENTS.md"))).toBe(true);
    expect(existsSync(join(base, "CLAUDE.md"))).toBe(true);
  });
  it("AGENTS.md covers stack, structure, and Next.js rules", () => {
    const agents = readFileSync(join(base, "AGENTS.md"), "utf8");
    expect(agents).toContain("Next.js 16");
    expect(agents).toContain("shadcn");
    expect(agents).toContain("better-auth");
    expect(agents).toContain("tRPC");
    expect(agents).toContain("use client");
    expect(agents).toContain("biome");
    expect(agents).toContain("{{projectName}}");
  });
  it("CLAUDE.md references AGENTS.md", () => {
    const claude = readFileSync(join(base, "CLAUDE.md"), "utf8");
    expect(claude).toBe("@AGENTS.md\n");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/unit/agent-rules.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Create AGENTS.md**

Create `templates/base/AGENTS.md`:

````markdown
# AGENTS.md

Project guidance for AI coding agents working in **{{projectName}}**.

## Stack

- **Next.js 16** (App Router, RSC) + **React 19** + **TypeScript**
- **Tailwind CSS v4** with CSS variables (`app/globals.css`)
- **shadcn/ui** (new-york style) components in `components/ui/`
- **Prisma** + the chosen database variant (see `.env.example`)
- **better-auth** for authentication (`features/auth/`)
- **tRPC v11** + **@tanstack/react-query** for typed APIs (`server/trpc/`)

## Project structure

- `app/` — routes, pages, and layouts (App Router)
- `features/` — feature-scoped modules (e.g. `features/auth/`)
- `server/trpc/` — tRPC router, procedures, and context
- `components/` — shared components; `components/ui/` holds shadcn/ui primitives
- `lib/` — shared utilities and client/provider setup
- `prisma/` — schema and migrations

## Next.js rules

- Prefer Server Components. Add `"use client"` only when a component needs hooks or event handlers.
- Server-side logic goes through tRPC procedures (`server/trpc/routers/`). Do not call Prisma directly from Client Components.
- Forms use react-hook-form with zod validation (`zodResolver`); schemas live in `features/*/lib/schemas.ts` and are shared with tRPC `.input()`.
- Use `useTransition` for pending/loading state instead of manual `useState` flags.
- Keep data fetching in Server Components or tRPC queries; avoid `useEffect` for fetching.
- Route groups and `_components` folders keep routing clean: `app/(dashboard)/settings/_components/settings-form.tsx`.

## Conventions

- Path alias `@/` maps to the project root.
- kebab-case for filenames and folders.
- `_components` folders for route-local components; feature code in `features/<name>/`.
- Run `npm run lint` (`biome check .`) and `npm run format` (`biome format --write .`) before committing.
````

- [ ] **Step 4: Create CLAUDE.md**

Create `templates/base/CLAUDE.md`:

```
@AGENTS.md
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run test/unit/agent-rules.test.ts`
Expected: PASS.

- [ ] **Step 6: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add templates/base/AGENTS.md templates/base/CLAUDE.md test/unit/agent-rules.test.ts
git commit -m "feat: add AGENTS.md and CLAUDE.md to base template"
```

---

### Task 8: End-to-end smoke verification

**Files:**
- None (verification only)

**Interfaces:**
- Consumes: full template + scaffold pipeline from Tasks 1-7.

- [ ] **Step 1: Build the CLI**

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 2: Scaffold a demo project**

Run:
```bash
rm -rf /c/Users/muham/AppData/Local/Temp/opencode/demo2
node dist/index.js demo2 --yes --no-install
```
Run from `C:\Users\muham\AppData\Local\Temp\opencode` (or use the `--cwd`-style behavior of the CLI; if the CLI only scaffolds into `process.cwd()`, create the temp dir and run there).

Expected: project `demo2` created.

- [ ] **Step 3: Verify generated files**

Run and confirm each:
```bash
test -f demo2/AGENTS.md && echo AGENTS-OK
test -f demo2/CLAUDE.md && echo CLAUDE-OK
grep -q react-hook-form demo2/package.json && echo RHF-OK
grep -q "@hookform/resolvers" demo2/package.json && echo RESOLVERS-OK
grep -q "Sign in" demo2/app/\(auth\)/signin/_components/sign-in-form.tsx && echo SIGNIN-OK
grep -q "form.handleSubmit" demo2/app/\(auth\)/signin/_components/sign-in-form.tsx && echo RHF-SIGNIN-OK
```
Expected: all `-OK` lines printed. Confirm AGENTS.md rendered `{{projectName}}` → `demo2`:
```bash
grep -q "working in \*\*demo2\*\*" demo2/AGENTS.md && echo TOKEN-OK
```

- [ ] **Step 4: Clean up the demo**

Run: `rm -rf /c/Users/muham/AppData/Local/Temp/opencode/demo2`

- [ ] **Step 5: Run full suite, typecheck, lint**

Run: `npx vitest run && npx tsc --noEmit && npx biome check .`
Expected: all green.

- [ ] **Step 6: Commit any remaining state (if any)**

If `git status` shows unexpected changes, review and commit them; otherwise note "no changes" and skip.
