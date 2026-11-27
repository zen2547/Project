import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { safeReturnTo } from "@/lib/return-to";
import { getAccessToken } from "@/lib/session/server";
import { signIn, signUp } from "./actions";
import { AuthForm } from "./auth-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Shared shell for /sign-in and /sign-up: the heading prerenders, the form needs the request. */
export function AuthPage({ mode, searchParams }: { mode: "sign-in" | "sign-up"; searchParams: SearchParams }) {
  const t = useTranslations("AuthPage");
  return (
    <div className="mx-auto flex w-full max-w-[400px] flex-col gap-6 px-4 py-10">
      <h1 className="text-[28px] leading-8 font-bold">{mode === "sign-up" ? t("signUpTitle") : t("signInTitle")}</h1>
      <Suspense fallback={<div className="h-80 motion-safe:animate-pulse rounded-md bg-secondary" aria-hidden="true" />}>
        <AuthFormForRequest mode={mode} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AuthFormForRequest({ mode, searchParams }: { mode: "sign-in" | "sign-up"; searchParams: SearchParams }) {
  const params = await searchParams;
  const returnTo = safeReturnTo(typeof params.returnTo === "string" ? params.returnTo : "/");
  // A Member who opens Sign in / Sign up goes straight to where they were heading.
  const locale = await getLocale();
  const t = await getTranslations("AuthPage");
  if (await getAccessToken()) redirect({ href: returnTo, locale });
  const notice =
    mode === "sign-in" && params.created === "1" ? t("created") : undefined;
  return (
    <>
      {returnTo !== "/" && (
        <p className="-mt-3 text-sm text-muted-foreground">{t("comeBack")}</p>
      )}
      <AuthForm mode={mode} action={(mode === "sign-up" ? signUp : signIn).bind(null, locale)} returnTo={returnTo} notice={notice} />
    </>
  );
}
