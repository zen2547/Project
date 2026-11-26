import Image from "next/image";
import { cn } from "@/lib/utils";

const POSTER_COLORS = ["violet", "teal", "wine", "moss", "bronze", "navy"] as const;
export type PosterColor = (typeof POSTER_COLORS)[number];

const BG: Record<PosterColor, string> = {
  violet: "bg-poster-violet",
  teal: "bg-poster-teal",
  wine: "bg-poster-wine",
  moss: "bg-poster-moss",
  bronze: "bg-poster-bronze",
  navy: "bg-poster-navy",
};

/** Same key → same colour, every time (design-tokens: PosterPlaceholder). */
export function posterColor(key: string): PosterColor {
  let hash = 0;
  for (const ch of key.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return POSTER_COLORS[hash % POSTER_COLORS.length];
}

type Props = {
  title: string;
  posterUrl?: string | null;
  /** The first Genre when known; it picks the colour and shows under the title. */
  genre?: string;
  size?: "sm" | "md" | "lg";
  /** Above-the-fold posters (the Movie hero) load eagerly. */
  priority?: boolean;
  className?: string;
};

const SIZES = { sm: "48px", md: "(min-width: 1280px) 200px, (min-width: 768px) 25vw, 50vw", lg: "(min-width: 768px) 220px, 110px" };

/**
 * A real poster from TMDB, or the placeholder: a colour picked from the Genre (or the title),
 * a scrim at the bottom, and the title on top. Decorative either way: the title is always shown as
 * text next to it, so alt="".
 */
export function Poster({ title, posterUrl, genre, size = "md", priority, className }: Props) {
  const frame = cn("relative aspect-[2/3] w-full overflow-hidden rounded-sm", className);
  if (posterUrl) {
    return (
      <div className={cn(frame, "bg-secondary")}>
        <Image src={posterUrl} alt="" fill sizes={SIZES[size]} className="object-cover" priority={priority} />
      </div>
    );
  }
  return (
    <div className={cn(frame, BG[posterColor(genre ?? title)], "flex flex-col justify-end p-3")} aria-hidden="true">
      <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-black/55 to-transparent" />
      {size !== "sm" && (
        <div className="relative">
          <p
            className={cn(
              "line-clamp-2 font-semibold text-white",
              size === "lg" ? "font-heading text-lg leading-6" : "text-sm leading-5",
            )}
          >
            {title}
          </p>
          {genre && <p className="text-xs text-white/75">{genre}</p>}
        </div>
      )}
    </div>
  );
}
