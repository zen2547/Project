import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { SignInLink } from "@/components/sign-in-link";
import { SiteSearch } from "@/components/site-search";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Every page. The account area reads the session, so it streams in behind <Suspense>
 * (Cache Components): the rest of the header is part of the static shell.
 */
export function SiteHeader({ account }: { account?: ReactNode }) {
  const guest = (
    <>
      <SignInLink className="hidden md:inline-flex" />
      <MobileMenu displayName={null} />
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-3 px-4 md:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden md:block">
          <Link href="/movies" className="rounded-md px-2 py-1 text-base hover:bg-secondary">
            Browse
          </Link>
        </nav>
        <SiteSearch className="hidden flex-1 md:block" />
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link
            href="/movies"
            aria-label="Search Movies"
            className="inline-flex size-10 items-center justify-center rounded-md border border-input md:hidden"
          >
            <SearchGlyph />
          </Link>
          <ThemeToggle />
          <Suspense fallback={guest}>{account ?? guest}</Suspense>
        </div>
      </div>
    </header>
  );
}

function SearchGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
