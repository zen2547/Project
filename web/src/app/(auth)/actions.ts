"use server";

import { redirect } from "next/navigation";
import { publicApi, unwrap } from "@/lib/api/client";
import { fieldErrors, isApiError } from "@/lib/api/errors";
import { safeReturnTo } from "@/lib/return-to";
import { signInSchema, signUpSchema, zodFieldErrors, type AuthField, type AuthFormState } from "@/lib/session/forms";
import { clearSession, getRefreshToken, setSession } from "@/lib/session/server";

const AUTH_FIELDS: readonly AuthField[] = ["email", "password", "displayName"];
const UNREACHABLE = "Can't reach ReelRate right now. Try again in a moment.";

/** Sign in: email + password → both cookies → back to returnTo (SPEC-web-session rules 2–3). */
export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { fields: zodFieldErrors(parsed.error), values };

  const { email, password, returnTo } = parsed.data;
  try {
    await setSession(await unwrap(publicApi.POST("/auth/login", { body: { email, password } })));
  } catch (error) {
    if (isApiError(error, "unauthorized")) return { form: error.messages, values };
    if (isApiError(error, "bad-request")) return { ...split(error.messages), values };
    return { form: [UNREACHABLE], values };
  }
  redirect(safeReturnTo(returnTo));
}

/** Sign up signs you in (rule 1): register, then log in with the same email and password. */
export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get("email") ?? ""), displayName: String(formData.get("displayName") ?? "") };
  if (!parsed.success) return { fields: zodFieldErrors(parsed.error), values };

  const { email, password, displayName, returnTo } = parsed.data;
  try {
    await unwrap(publicApi.POST("/auth/register", { body: { email, password, displayName } }));
  } catch (error) {
    if (isApiError(error, "conflict")) return { fields: { email: error.messages[0] }, values };
    if (isApiError(error, "bad-request")) return { ...split(error.messages), values };
    return { form: [UNREACHABLE], values };
  }

  try {
    await setSession(await unwrap(publicApi.POST("/auth/login", { body: { email, password } })));
  } catch {
    const target = safeReturnTo(returnTo);
    redirect(`/sign-in?created=1${target === "/" ? "" : `&returnTo=${encodeURIComponent(target)}`}`);
  }
  redirect(safeReturnTo(returnTo));
}

/** Sign out of this device: revoke the refresh token's family, clear both cookies (rule 7). */
export async function signOut(): Promise<void> {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    // A failed call still signs out locally.
    await publicApi.POST("/auth/logout", { body: { refreshToken } }).catch(() => undefined);
  }
  await clearSession();
  redirect("/");
}

function split(messages: string[]): Pick<AuthFormState, "fields" | "form"> {
  const { fields, form } = fieldErrors(messages, AUTH_FIELDS);
  return { fields, form: form.length ? form : undefined };
}
