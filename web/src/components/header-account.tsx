import { signOut } from "@/app/[locale]/(auth)/actions";
import { AccountMenu } from "@/components/account-menu";
import { MobileMenu } from "@/components/mobile-menu";
import { SignInLink } from "@/components/sign-in-link";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentMember } from "@/lib/session/server";

/**
 * The account corner of the header. Reads the session, so SiteHeader renders it behind <Suspense>.
 * If the API can't be reached the header still renders, as a Guest.
 */
export async function HeaderAccount() {
  const member = await getCurrentMember().catch(() => null);
  if (!member) {
    return (
      <>
        <SignInLink className="hidden md:inline-flex" />
        <MobileMenu displayName={null} />
      </>
    );
  }
  // Server Actions can't read the [locale] root param: bind it, so Sign out lands on Home in this language.
  const signOutHere = signOut.bind(null, await getLocale());
  const t = await getTranslations("Common");
  return (
    <>
      <AccountMenu displayName={member.displayName} signOutAction={signOutHere} />
      <MobileMenu
        displayName={member.displayName}
        signOut={
          <form action={signOutHere}>
            <button type="submit" className="flex min-h-11 w-full items-center rounded-md px-3 text-base text-destructive hover:bg-secondary">
              {t("signOut")}
            </button>
          </form>
        }
      />
    </>
  );
}
