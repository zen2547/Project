"use client";

import { MenuIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import { useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signInHref } from "@/lib/return-to";
import { cn } from "@/lib/utils";

type Props = {
  /** The signed-in Member's Display Name, or null for a Guest. */
  displayName: string | null;
  /** The Sign out control (a Server Action form), shown for Members. */
  signOut?: ReactNode;
};

const itemClass = "flex min-h-11 items-center rounded-md px-3 text-base hover:bg-secondary";

// Mobile only (<768px). Closes itself after a link is followed.
export function MobileMenu({ displayName, signOut }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" size="icon" aria-label="Open menu" className="md:hidden">
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="gap-2 p-4">
        <SheetHeader className="p-0">
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Mobile" className="flex flex-col gap-1">
          <Link href="/movies" className={itemClass} onClick={close}>
            Browse
          </Link>
          <Link href="/about" className={itemClass} onClick={close}>
            About
          </Link>
          {displayName ? (
            <>
              <p className="mt-3 px-3 text-sm text-muted-foreground">Signed in as {displayName}</p>
              <Link href="/me/watchlist" className={itemClass} onClick={close}>
                My Watchlist
              </Link>
              <Link href="/me/watched" className={itemClass} onClick={close}>
                My Watched
              </Link>
              <Link href="/me/reviews" className={itemClass} onClick={close}>
                My Reviews
              </Link>
              {signOut}
            </>
          ) : (
            <Link
              href={signInHref(pathname)}
              className={cn(buttonVariants(), "mt-3")}
              onClick={close}
            >
              Sign in
            </Link>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
