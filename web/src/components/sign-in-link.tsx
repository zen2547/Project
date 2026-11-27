"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { signInHref } from "@/lib/return-to";
import { cn } from "@/lib/utils";

// "Sign in" from any page brings the Guest back to that page afterwards.
export function SignInLink({ className }: { className?: string }) {
  const pathname = usePathname();
  const t = useTranslations("Common");
  return (
    <Link href={signInHref(pathname)} className={cn(buttonVariants({ variant: "secondary" }), className)}>
      {t("signIn")}
    </Link>
  );
}
