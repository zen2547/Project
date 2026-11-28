import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Suspense, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { SignInLink } from "@/components/sign-in-link";
import { ScrollState } from "@/components/scroll-state";
import { SiteSearch } from "@/components/site-search";
import { LanguageSwitch } from "@/components/language-switch";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Every page. The account area reads the session, so it streams in behind <Suspense>
 * (Cache Components): the rest of the header is part of the static shell.
 */
export function SiteHeader({ account }: { account?: ReactNode }) {
  const t = useTranslations("SiteHeader");
  const tc = useTranslations("Common");
  // Shown until the account area streams in. It must not read the URL (it sits outside Suspense),
  // so it's a plain Sign in link and an inert menu button of the same size.
  const placeholder = (
    <>
      <Link href="/sign-in" className={cn(buttonVariants({ variant: "secondary" }), "hidden md:inline-flex")}>
        {tc("signIn")}
      </Link>
      <span
        className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "opacity-60 md:hidden")}
        aria-hidden="true"
      >
        <MenuIcon />
      </span>
    </>
  );
  const guest = (
    <>
      <SignInLink className="hidden md:inline-flex" />
      <MobileMenu displayName={null} />
    </>
  );
  return (
    <header data-site-header="" className="glass-bar sticky top-0 z-40">
      <ScrollState />
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-3 px-4 md:px-8">
        <Logo />
        <nav aria-label={t("mainNav")} className="hidden md:block">
          <Link href="/movies" className="rounded-md px-2 py-1 text-base hover:bg-secondary">
            {t("browse")}
          </Link>
        </nav>
        <SiteSearch className="hidden flex-1 md:block" />
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link
            href="/movies"
            aria-label={t("searchMovies")}
            className="inline-flex size-10 items-center justify-center rounded-md border border-input md:hidden"
          >
            <SearchGlyph />
          </Link>
          <LanguageSwitch />
          <ThemeToggle />
          <Suspense fallback={placeholder}>{account ?? guest}</Suspense>
        </div>
      </div>
    </header>
  );
}

function SearchGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
