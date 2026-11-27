import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo, SLOGAN } from "@/components/logo";

// TMDB's terms require this notice (ADR 0003). The badge stands in for TMDB's official logo file.
export function SiteFooter() {
  const t = useTranslations("Footer");
  const tc = useTranslations("Common");
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-1.5 px-4 pt-8 md:flex-row md:items-center md:gap-4 md:px-8">
        <Logo />
        <p className="text-sm text-muted-foreground">{SLOGAN}</p>
      </div>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:px-8">
        <span className="w-fit rounded-sm bg-secondary px-2 py-1 font-semibold text-foreground">TMDB</span>
        <p className="md:flex-1">{tc("tmdbNotice")}</p>
        <Link href="/about" className="text-sm text-gold-text underline underline-offset-2">
          {t("about")}
        </Link>
      </div>
    </footer>
  );
}
