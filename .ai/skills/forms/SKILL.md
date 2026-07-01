---
name: forms
description: >-
  Use whenever you build or edit a form, input flow, or any user-entered data
  that needs validation in this Expo app — login/signup, settings, create/edit
  screens, search filters with rules, etc. Forms MUST use React Hook Form for
  state + Zod for validation, wired via @hookform/resolvers/zod; do NOT manage
  inputs with ad-hoc useState or validate by hand. Covers the schema-as-source-
  of-truth pattern, Controller wiring to the app's UI inputs, error display, and
  submitting through a mutation. Invoke before writing any form, even a
  "simple" two-field one.
---

# Forms (Zod + React Hook Form)

Every form is built from two pieces: a **Zod schema** that defines the shape,
the validation rules, and the TypeScript type; and **React Hook Form** that owns
the input state and runs the schema on submit. This keeps validation declarative
and the inferred type always in sync with the rules — no manual `useState` per
field, no hand-written validation. The auth forms are the reference.

## 1. Schema first — `<feature>/schemas.ts`

Define the rules in Zod and derive the type with `z.infer`. The schema is the
single source of truth; the form's generic comes from it.

```ts
import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;
```

- Put a **human-readable message** in every validator — it's what the UI shows.
- Cross-field rules use `.refine(..., { message, path })` so the error attaches
  to the right field (see `registerSchema`'s password-match check).
- Client-only fields (e.g. `confirmPassword`) live in the schema for validation,
  then get stripped before the API call — do the stripping in the mutation's
  `mutationFn`, not the component (see `useRegisterMutation`).

## 2. Wire the form — `useForm` + `zodResolver`

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

const { control, handleSubmit, formState } = useForm<LoginInput>({
  resolver: zodResolver(loginSchema),
  defaultValues: { email: "", password: "" },
});
```

- Type `useForm` with the inferred type; pass the matching `zodResolver`.
- Always set `defaultValues` for every field (controlled-from-first-render).

## 3. Bind RN inputs with `Controller`

React Native inputs aren't DOM inputs, so connect each through `Controller` to
the app's themed `TextInput` (from `@/components/ui/TextInput`) — not a raw RN
`TextInput`, so styling/theming and the `label`/`error` props come for free.

```tsx
<Controller
  control={control}
  name="email"
  render={({ field: { onChange, onBlur, value } }) => (
    <TextInput
      label="Email"
      value={value}
      onChangeText={onChange}
      onBlur={onBlur}
      error={formState.errors.email?.message}
      autoCapitalize="none"
      keyboardType="email-address"
    />
  )}
/>
```

- Map `onChangeText → onChange`, pass `onBlur` and `value` through.
- Show the field error via `formState.errors.<name>?.message`.
- Set the right mobile keyboard hints (`keyboardType`, `autoComplete`,
  `textContentType`, `returnKeyType`) — see `LoginForm.tsx`/`RegisterForm.tsx`.

## 4. Submit through a mutation

Forms that hit the API submit via a React Query mutation (see the
**data-fetching** skill), not a bare fetch:

```tsx
const onSubmit = handleSubmit((values) => loginMutation.mutate(values));
// gate the button on loginMutation.isPending
// show server errors with getErrorMessage(loginMutation.error)
```

`handleSubmit` only calls your callback when the schema passes, so the values are
already validated and correctly typed.

## Checklist

- Rules + type defined once in a Zod schema (`z.infer` for the type).
- `useForm<Type>({ resolver: zodResolver(schema), defaultValues })`.
- Each field bound via `Controller` to the themed `TextInput`, with `error` shown.
- API submit goes through a mutation; button gated on `isPending`.
- Client-only fields stripped before the request.
