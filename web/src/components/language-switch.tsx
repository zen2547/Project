"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { buttonVariants } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * "ไทย" on English pages, "EN" on Thai ones (SPEC-web-i18n): the same page in the other language.
 * next-intl stores the choice in NEXT_LOCALE, so the proxy never overrides it again.
 * It reads the URL only when clicked: the header is part of every page's static shell, which can't
 * depend on the URL (Cache Components).
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("LanguageSwitch");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const other = locale === "th" ? "en" : "th";

  return (
    <button
      type="button"
      lang={other}
      aria-label={t("ariaLabel")}
      disabled={pending}
      onClick={() =>
        startTransition(() => router.replace(currentPath(), { locale: other }))
      }
      className={cn(buttonVariants({ variant: "secondary" }), "min-w-11 px-2.5 font-semibold", className)}
    >
      {t("label")}
    </button>
  );
}

/** This page's path and query without the language prefix (`/th/movies?page=2` → `/movies?page=2`). */
export function currentPath(location: Pick<Location, "pathname" | "search"> = window.location) {
  const path = location.pathname.replace(/^\/th(?=\/|$)/, "") || "/";
  return path + location.search;
}
