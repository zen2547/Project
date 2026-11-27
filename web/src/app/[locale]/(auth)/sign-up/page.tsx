import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { asLocale } from "@/lib/locale";
import { AuthPage } from "../auth-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-up">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "AuthPage" });
  return { title: t("signUpMeta") };
}

export default function SignUpPage({ searchParams }: PageProps<"/[locale]/sign-up">) {
  return <AuthPage mode="sign-up" searchParams={searchParams} />;
}
