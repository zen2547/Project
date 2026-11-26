import { z } from "zod";

// Same limits as SPEC-identity, checked in the browser's server round-trip before the API sees them.
export const signInSchema = z.object({
  email: z.email("Enter a valid email address").trim(),
  password: z.string().min(1, "Enter your password"),
  returnTo: z.string().optional(),
});

export const signUpSchema = z.object({
  email: z.email("Enter a valid email address").trim(),
  password: z.string().min(8, "Use at least 8 characters"),
  displayName: z.string().trim().min(2, "Use 2 to 40 characters").max(40, "Use 2 to 40 characters"),
  returnTo: z.string().optional(),
});

export type AuthField = "email" | "password" | "displayName";

export type AuthFormState = {
  /** Message per field, shown under that field. */
  fields?: Partial<Record<AuthField, string>>;
  /** Messages for the whole form (e.g. wrong credentials), shown above it. */
  form?: string[];
  /** What the person typed, so a failed submit keeps it (never the password). */
  values?: { email?: string; displayName?: string };
};

/** Turns Zod issues into one message per field. */
export function zodFieldErrors(error: z.ZodError): AuthFormState["fields"] {
  const fields: Partial<Record<AuthField, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as AuthField;
    if (key && !fields[key]) fields[key] = issue.message;
  }
  return fields;
}
