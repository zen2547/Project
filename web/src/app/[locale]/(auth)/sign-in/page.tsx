import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { asLocale } from "@/lib/locale";
import { AuthPage } from "../auth-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "AuthPage" });
  return { title: t("signInMeta") };
}

export default function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  return <AuthPage mode="sign-in" searchParams={searchParams} />;
}
