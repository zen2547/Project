"use client";

import { CheckIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { addFromTmdb } from "./tmdb-actions";

type Props = {
  tmdbId: number;
  /** Named for screen readers, so a list of "Add to Lumen" buttons says which film each adds. */
  title: string;
  /** Where Sign in leads back to this search, for a session that ended meanwhile. */
  signInHref: string;
};

/**
 * "Add to Lumen" (SPEC-add-from-tmdb): imports the film and stays on the search, so a Member can add
 * several in a row. While it runs the button says "Adding…"; once added it becomes "Added", a link
 * to the new Movie page. A failure comes back as a toast and the button returns. Adds clicked in
 * quick succession queue up (Next runs one Server Action at a time) and each button shows its own
 * state.
 */
export function AddToLumenButton({ tmdbId, title, signInHref }: Props) {
  const t = useTranslations("TmdbSection");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [movieId, setMovieId] = useState<number | null>(null);

  const add = () =>
    startTransition(async () => {
      const result = await addFromTmdb(tmdbId);
      if ("movieId" in result) {
        setMovieId(result.movieId);
        toast.success(t("addedToast", { title }));
      } else if (result.error === "signed-out") router.push(signInHref);
      else toast.error(te(result.error));
    });

  if (movieId !== null) {
    return (
      <Link
        href={`/movies/${movieId}`}
        aria-label={`${t("added")}: ${title}`}
        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-gold/45 text-sm font-medium text-gold-text hover:bg-secondary"
      >
        <CheckIcon className="size-4" aria-hidden="true" />
        {t("added")}
      </Link>
    );
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      pending={pending}
      onClick={add}
      // Starts with the visible label (WCAG label-in-name) and adds which film it is for.
      aria-label={pending ? `${t("adding")}: ${title}` : `${t("add")}: ${title}`}
      className="w-full"
    >
      {!pending && <PlusIcon aria-hidden="true" />}
      {pending ? t("adding") : t("add")}
    </Button>
  );
}
