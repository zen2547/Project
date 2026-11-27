import { useTranslations } from "next-intl";

// The API (and the forms' own checks) speak English. The web maps the messages it knows to keys in
// the `Errors` namespace, so a Thai page shows Thai; anything unknown becomes `generic`
// (docs/web/SPEC-web-i18n.md → API error messages). The API itself is unchanged.

export type ApiMessageKey =
  | "generic"
  | "invalidCredentials"
  | "emailTaken"
  | "displayNameTaken"
  | "passwordTooShort"
  | "reviewTooLong"
  | "rateLimited"
  | "notFound"
  | "unreachable"
  | "tmdbNotFound"
  | "tmdbNoReleaseDate"
  | "tmdbRateLimited"
  | "tmdbNotSetUp"
  | "tmdbUnreachable"
  | "validEmail"
  | "enterPassword"
  | "displayNameLength"
  | "pickScore";

// First match wins. Patterns are loose on purpose: the same rule shows up as the API's Zod message
// ("Too small: expected string to have >=8 characters") and as the form's own ("Use at least 8 characters").
const RULES: [RegExp, ApiMessageKey][] = [
  [/invalid email or password/i, "invalidCredentials"],
  [/email already in use/i, "emailTaken"],
  [/display ?name.*(taken|already|in use|exists)/i, "displayNameTaken"],
  [/enter a valid email|invalid email/i, "validEmail"],
  [/enter your password/i, "enterPassword"],
  [/at least 8 characters|>=\s*8\b/i, "passwordTooShort"],
  [/2 to 40 characters|>=\s*2\b|<=\s*40\b/i, "displayNameLength"],
  [/2,?000|too long/i, "reviewTooLong"],
  [/pick a score|^score\b/i, "pickScore"],
  // Adding a Movie from TMDB (SPEC-add-from-tmdb): the API's own sentences, before the generic ones.
  [/no film with that id/i, "tmdbNotFound"],
  [/no release date/i, "tmdbNoReleaseDate"],
  [/too many (searches|films)/i, "tmdbRateLimited"],
  [/adding from tmdb isn'?t set up/i, "tmdbNotSetUp"],
  [/tmdb isn'?t answering/i, "tmdbUnreachable"],
  [/too many requests|throttl|rate limit/i, "rateLimited"],
  [/can'?t reach/i, "unreachable"],
  [/not found$/i, "notFound"],
];

/** The `Errors` key for a message from the API or a form check; unknown messages are `generic`. */
export function apiMessageKey(message: string | null | undefined): ApiMessageKey {
  if (!message) return "generic";
  return RULES.find(([pattern]) => pattern.test(message))?.[1] ?? "generic";
}

/** For Client Components: turns an API or form message into text in the current language. */
export function useApiMessage() {
  const t = useTranslations("Errors");
  return (message: string | null | undefined) => t(apiMessageKey(message));
}
