"use server";

import { hasLocale } from "next-intl";
import { redirect } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicApi, unwrap } from "@/lib/api/client";
import { fieldErrors, isApiError } from "@/lib/api/errors";
import { safeReturnTo } from "@/lib/return-to";
import { signInSchema, signUpSchema, zodFieldErrors, type AuthField, type AuthFormState } from "@/lib/session/forms";
import { clearSession, getRefreshToken, setSession } from "@/lib/session/server";

const AUTH_FIELDS: readonly AuthField[] = ["email", "password", "displayName"];
const UNREACHABLE = "Can't reach Lumen right now. Try again in a moment.";

// Server Actions can't read the [locale] root param, so the page binds its language as the first
// argument; redirects then stay in that language.
const asLocale = (value: string): Locale => (hasLocale(routing.locales, value) ? value : routing.defaultLocale);

/** Sign in: email + password → both cookies → back to returnTo (SPEC-web-session rules 2–3). */
export async function signIn(locale: string, _prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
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
  return redirect({ href: safeReturnTo(returnTo), locale: asLocale(locale) });
}

/** Sign up signs you in (rule 1): register, then log in with the same email and password. */
export async function signUp(locale: string, _prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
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
    return redirect({
      href: `/sign-in?created=1${target === "/" ? "" : `&returnTo=${encodeURIComponent(target)}`}`,
      locale: asLocale(locale),
    });
  }
  return redirect({ href: safeReturnTo(returnTo), locale: asLocale(locale) });
}

/** Sign out of this device: revoke the refresh token's family, clear both cookies (rule 7). */
export async function signOut(locale: string): Promise<void> {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    // A failed call still signs out locally.
    await publicApi.POST("/auth/logout", { body: { refreshToken } }).catch(() => undefined);
  }
  await clearSession();
  redirect({ href: "/", locale: asLocale(locale) });
}

function split(messages: string[]): Pick<AuthFormState, "fields" | "form"> {
  const { fields, form } = fieldErrors(messages, AUTH_FIELDS);
  return { fields, form: form.length ? form : undefined };
}
