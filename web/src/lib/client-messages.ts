import type { AbstractIntlMessages } from "next-intl";

// Client Components get only the namespaces they use (docs/web/SPEC-web-i18n.md → Rendering and
// caching), so a page doesn't ship the whole Thai/English dictionary. A Client Component that
// calls useTranslations("X") needs "X" here; src/test/client-messages.test.ts checks that.
export const CLIENT_NAMESPACES = [
  "Common", // MobileMenu, AccountMenu, SignInLink, Sheet and Dialog's Close
  "LanguageSwitch",
  "MobileMenu",
  "ThemeToggle",
  "MovieRow", // also RowError
  "MoviePeek", // the Home row hover peek
  "Hero",
  "RatingBadge", // shared by the Hero and Movie cards
  "ScorePicker",
  "MovieMedia",
  "LibraryButtons",
  "ReviewPanel",
  "BrowseFilters",
  "Library", // LibraryGrid
  "MyServices", // MyServicesCard
  "AuthForm",
  "Errors", // the API-message mapper, used by the forms and AddToLuminButton
  "TmdbSection", // AddToLuminButton
  "Person", // PersonBio
  "Error", // error.tsx
] as const;

/** The messages the browser needs: the namespaces above and nothing else. */
export function clientMessages(messages: AbstractIntlMessages): AbstractIntlMessages {
  return Object.fromEntries(CLIENT_NAMESPACES.flatMap((ns) => (ns in messages ? [[ns, messages[ns]]] : [])));
}
