import type { HeroMovie } from "@/lib/data/hero";

/** Frosted controls that sit on a photo: always dark glass, whatever the theme. */
export const ON_IMAGE_GLASS =
  "border border-white/25 bg-black/30 text-white backdrop-blur-md backdrop-saturate-150 transition-[background-color,scale] duration-200 ease-(--ease-out-expo) hover:bg-black/50 motion-safe:active:scale-95";

/** The hero picture: the backdrop, or the poster when the Movie has no Photo. */
export function heroImage(movie: HeroMovie) {
  return movie.backdropUrl ?? movie.posterUrl;
}
