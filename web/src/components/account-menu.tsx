"use client";

import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Desktop: the Member's Display Name opens My Watchlist / My Watched / My Reviews / Sign out. */
export function AccountMenu({ displayName, signOutAction }: { displayName: string; signOutAction: () => Promise<void> }) {
  const t = useTranslations("Common");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="hidden max-w-48 md:inline-flex">
          <span className="truncate">{displayName}</span>
          <ChevronDownIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="font-normal text-muted-foreground">{t("signedInAs", { name: displayName })}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/me/watchlist">{t("myWatchlist")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/me/watched">{t("myWatched")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/me/reviews">{t("myReviews")}</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action={signOutAction}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              {t("signOut")}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
