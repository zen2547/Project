"use client";

import { CheckIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setInWatchlist, setWatched, type ActionResult } from "./actions";

type State = { inWatchlist: boolean; watched: boolean };
type Props = {
  movieId: number;
  /** null for a Guest: both buttons send them to Sign in (and come back, without doing the action). */
  initial: State | null;
  signInHref: string;
};

/**
 * SPEC-web-library: optimistic toggles. The pressed state flips at once; a failed call flips it
 * back with a toast. The label changes with the state, not only the colour (aria-pressed too).
 */
export function LibraryButtons({ movieId, initial, signInHref }: Props) {
  const t = useTranslations("LibraryButtons");
  const router = useRouter();
  const [state, setState] = useState<State>(initial ?? { inWatchlist: false, watched: false });
  const [, startTransition] = useTransition();
  const guest = initial === null;

  const toggle = (
    key: keyof State,
    action: (id: number, on: boolean) => Promise<ActionResult>,
    failText: string,
  ) => {
    if (guest) {
      router.push(signInHref);
      return;
    }
    const next = !state[key];
    setState((s) => ({ ...s, [key]: next }));
    startTransition(async () => {
      const result = await action(movieId, next);
      if (result.ok) return;
      setState((s) => ({ ...s, [key]: !next }));
      if (result.reason === "signed-out") router.push(signInHref);
      else toast.error(failText);
    });
  };

  const inWl = !guest && state.inWatchlist;
  const isW = !guest && state.watched;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant={inWl ? "default" : "secondary"}
        aria-pressed={inWl}
        className={inWl ? "bg-foreground text-background hover:bg-foreground/90" : undefined}
        onClick={() => toggle("inWatchlist", setInWatchlist, t("watchlistFailed"))}
      >
        {inWl ? (
          <CheckIcon
            key="wl-on"
            aria-hidden="true"
            className="animate-in fade-in duration-200 ease-(--ease-out-expo) motion-safe:zoom-in-50"
          />
        ) : (
          <PlusIcon key="wl-off" aria-hidden="true" />
        )}
        {inWl ? t("inWatchlist") : t("watchlist")}
      </Button>
      <Button
        variant={isW ? "default" : "secondary"}
        aria-pressed={isW}
        className={isW ? "bg-foreground text-background hover:bg-foreground/90" : undefined}
        onClick={() => toggle("watched", setWatched, t("watchedFailed"))}
      >
        {isW && (
          <CheckIcon
            key="w-on"
            aria-hidden="true"
            className="animate-in fade-in duration-200 ease-(--ease-out-expo) motion-safe:zoom-in-50"
          />
        )}
        {isW ? t("watched") : t("markWatched")}
      </Button>
    </div>
  );
}

/** Same size as the real buttons while personal state loads: no layout shift. */
export function LibraryButtonsPlaceholder() {
  const t = useTranslations("LibraryButtons");
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" disabled>
        <PlusIcon aria-hidden="true" />
        {t("watchlist")}
      </Button>
      <Button variant="secondary" disabled>
        {t("markWatched")}
      </Button>
    </div>
  );
}
