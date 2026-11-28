"use client";

import { ExternalLinkIcon, PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { youtubeId } from "@/lib/format";

type Trailer = { id: number; title: string; youtubeUrl: string };

/**
 * Click-to-play (SPEC-web-movie rule 5): the browser loads nothing from YouTube until the play
 * button is pressed (the cover comes through our own image optimizer), then a youtube-nocookie
 * iframe replaces it. Links that can't be embedded open YouTube.
 */
export function TrailerPlayer({ trailer, movieTitle }: { trailer: Trailer; movieTitle: string }) {
  const t = useTranslations("MovieMedia");
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  // Next keeps a page you left alive but hidden (React Activity), so a playing YouTube frame would
  // keep sounding behind the next page. Hiding a page runs its effects' cleanups: blank the frame
  // right there (stops the sound at once) and show the cover again if you come back.
  useEffect(() => {
    if (!playing) return;
    const node = frame.current;
    return () => {
      if (node) node.src = "about:blank";
      setPlaying(false);
    };
  }, [playing]);

  // maxresdefault (1280×720) is sharp but missing for some videos; then fall back to hqdefault
  // (480×360, always there).
  const [cover, setCover] = useState<"maxresdefault" | "hqdefault">("maxresdefault");
  const id = youtubeId(trailer.youtubeUrl);

  if (!id) {
    return (
      <a
        href={trailer.youtubeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-gold-text underline underline-offset-2"
      >
        {t("watchOnYouTube", { title: trailer.title })} <ExternalLinkIcon className="size-4" aria-hidden="true" />
      </a>
    );
  }
  if (playing) {
    return (
      <iframe
        ref={frame}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
        title={t("iframeTitle", { movie: movieTitle, trailer: trailer.title })}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        className="aspect-video w-full rounded-md border-0"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={t("playLabel", { movie: movieTitle, trailer: trailer.title })}
      className="group relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-md bg-secondary"
    >
      {/* The video's YouTube cover, fetched by our own image optimizer: the browser still sends
          nothing to YouTube until play is pressed (rule 5). */}
      <Image
        src={`https://i.ytimg.com/vi/${id}/${cover}.jpg`}
        onError={() => setCover("hqdefault")}
        alt=""
        fill
        sizes="(min-width: 1024px) 760px, 100vw"
        className="object-cover transition-[scale] duration-500 ease-(--ease-out-expo) motion-safe:group-hover:scale-[1.03]"
      />
      <span
        className="absolute inset-0 bg-black/35 transition-colors duration-300 group-hover:bg-black/20"
        aria-hidden="true"
      />
      <span className="absolute inset-x-0 top-0 truncate bg-gradient-to-b from-black/70 to-transparent px-4 pt-3 pb-8 text-left text-sm font-medium text-white">
        {trailer.title}
      </span>
      <span className="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_-6px_rgb(0_0_0/0.6)] transition-[scale,box-shadow] duration-300 ease-(--ease-out-expo) group-hover:shadow-[0_0_0_8px_color-mix(in_oklab,var(--rr-accent)_30%,transparent)] motion-safe:group-hover:scale-110 motion-safe:group-active:scale-95">
        <PlayIcon className="ml-1 size-7 fill-current" aria-hidden="true" />
      </span>
      <span className="relative font-semibold text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.7)]">
        {t("play")}
      </span>
    </button>
  );
}

type CastMember = { creditId: number; personId: number; name: string; character: string | null };

/** Billing order; the first 10, then "Show all". */
export function CastList({ cast }: { cast: CastMember[] }) {
  const t = useTranslations("MovieMedia");
  const [all, setAll] = useState(false);
  const shown = all ? cast : cast.slice(0, 10);
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((c) => (
          <li key={c.creditId}>
            <Link
              href={`/people/${c.personId}`}
              className="flex items-center gap-3 rounded-md p-1 hover:bg-secondary"
              prefetch={false}
            >
              <span
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-muted-foreground"
                aria-hidden="true"
              >
                {initials(c.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{c.name}</span>
                {c.character && (
                  <span className="block truncate text-sm text-muted-foreground">{c.character}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {cast.length > 10 && (
        <Button variant="ghost" className="mt-2 w-fit" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? t("showFewer") : t("showAll", { count: cast.length })}
        </Button>
      )}
    </>
  );
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
