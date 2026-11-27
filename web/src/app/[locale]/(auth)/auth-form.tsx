"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AuthField, AuthFormState } from "@/lib/session/forms";
import { cn } from "@/lib/utils";

type Props = {
  mode: "sign-in" | "sign-up";
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  returnTo: string;
  /** Shown above the form, e.g. "Account created, please sign in". */
  notice?: string;
};

/**
 * Sign in / Sign up (SPEC-web-session). React resets the form after each submit, so the email and
 * Display Name come back through `defaultValue` and the password field is left empty on purpose.
 */
export function AuthForm({ mode, action, returnTo, notice }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [showPassword, setShowPassword] = useState(false);
  const signUp = mode === "sign-up";
  const errorId = useId();
  const other = signUp ? "/sign-in" : "/sign-up";
  const otherHref = returnTo === "/" ? other : `${other}?returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate aria-describedby={state.form ? errorId : undefined}>
      <input type="hidden" name="returnTo" value={returnTo} />
      {notice && !state.form && (
        <p role="status" className="rounded-md border border-border bg-secondary p-3 text-sm">
          {notice}
        </p>
      )}
      <div aria-live="polite">
        {state.form && (
          <p id={errorId} role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">
            {state.form.join(" ")}
          </p>
        )}
      </div>

      <Field name="email" label="Email" error={state.fields?.email}>
        {(p) => (
          <input
            {...p}
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            key={`email-${state.values?.email ?? ""}`}
            autoFocus
          />
        )}
      </Field>

      <Field name="password" label="Password" error={state.fields?.password} hint={signUp ? "At least 8 characters" : undefined}>
        {(p) => (
          <div className="relative">
            <input
              {...p}
              type={showPassword ? "text" : "password"}
              autoComplete={signUp ? "new-password" : "current-password"}
              className={cn(p.className, "pr-12")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
            </button>
          </div>
        )}
      </Field>

      {signUp && (
        <Field name="displayName" label="Display Name" error={state.fields?.displayName} hint="Shown on your Reviews, 2 to 40 characters">
          {(p) => (
            <input
              {...p}
              type="text"
              // oxlint-disable-next-line jsx-a11y/autocomplete-valid -- "nickname" is a valid HTML autofill token
              autoComplete="nickname"
              maxLength={40}
              defaultValue={state.values?.displayName}
              key={`dn-${state.values?.displayName ?? ""}`}
            />
          )}
        </Field>
      )}

      <Button type="submit" pending={pending} className="mt-2">
        {signUp ? "Create account" : "Sign in"}
      </Button>

      <p className="text-sm text-muted-foreground">
        {signUp ? "Already a Member? " : "New to Lumen? "}
        <Link href={otherHref} className="text-gold-text underline underline-offset-2">
          {signUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}

type InputProps = {
  id: string;
  name: AuthField;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  className: string;
};

function Field({
  name,
  label,
  error,
  hint,
  children,
}: {
  name: AuthField;
  label: string;
  error?: string;
  hint?: string;
  children: (props: InputProps) => React.ReactNode;
}) {
  // useId: Next keeps the previous page (e.g. Sign in) hidden in the DOM after navigating, so fixed ids would collide.
  const id = `${useId()}-${name}`;
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": described,
        className: cn(
          "h-11 w-full rounded-sm border bg-secondary px-3 text-base focus-visible:outline-2 focus-visible:outline-ring",
          error ? "border-2 border-destructive" : "border-input",
        ),
      })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
