"use client";

import { PlusIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { addFromTmdb } from "./tmdb-actions";

type Props = {
  tmdbId: number;
  /** Named for screen readers, so a list of "Add to Lumen" buttons says which film each adds. */
  title: string;
  /** Where Sign in leads back to this search, for a session that ended meanwhile. */
  signInHref: string;
};

/**
 * "Add to Lumen" (SPEC-add-from-tmdb): the Server Action imports the film and redirects to its Movie
 * page. While it runs the button says "Adding…" and can't be pressed twice; a failure comes back as
 * a toast and the button returns.
 */
export function AddToLuminButton({ tmdbId, title, signInHref }: Props) {
  const t = useTranslations("TmdbSection");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      const { error } = await addFromTmdb(locale, tmdbId);
      if (error === "signed-out") router.push(signInHref);
      else toast.error(te(error));
    });

  return (
    <Button
      variant="secondary"
      size="sm"
      pending={pending}
      onClick={add}
      // Starts with the visible label (WCAG label-in-name) and adds which film it is for.
      aria-label={pending ? t("adding") : `${t("add")}: ${title}`}
      className="w-full"
    >
      {!pending && <PlusIcon aria-hidden="true" />}
      {pending ? t("adding") : t("add")}
    </Button>
  );
}
