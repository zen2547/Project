"use client";

/**
 * next/image loader (next.config.ts → images.loaderFile), docs/DEPLOY.md → Images.
 *
 * TMDB already serves every picture in a few fixed widths from its own CDN, so a TMDB image is
 * requested straight from TMDB at the smallest width that covers what the layout asks for (never
 * larger than the width the Import stored). That keeps them out of the host's image-optimisation
 * quota (Vercel's free plan allows only a small number of source images a month).
 *
 * A YouTube trailer cover goes through our own route (app/api/trailer-cover), so the browser keeps
 * fetching it from our origin and never calls YouTube before play (SPEC-web-movie rule 5). A custom
 * loader turns Next's built-in optimiser off, so there is no /_next/image to fall back on.
 */

// TMDB's sizes per image family, smallest first. The family is recognised by the width the Import
// stored: posters w500, backdrops w1280, People photos w185, service logos w92.
const FAMILIES: Record<string, readonly string[]> = {
  w500: ["w92", "w154", "w185", "w342", "w500"],
  w1280: ["w300", "w780", "w1280"],
  w185: ["w45", "w185"],
  w92: ["w45", "w92"],
};

const TMDB = /^https:\/\/image\.tmdb\.org\/t\/p\/(w\d+|original)\/(.+)$/;

export function tmdbSized(src: string, width: number): string | null {
  const match = TMDB.exec(src);
  if (!match) return null;
  const [, stored, file] = match;
  const sizes = FAMILIES[stored];
  if (!sizes) return src;
  const pick = sizes.find((size) => Number(size.slice(1)) >= width) ?? stored;
  return `https://image.tmdb.org/t/p/${pick}/${file}`;
}

const YOUTUBE_COVER = /^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/(maxresdefault|hqdefault)\.jpg$/;

export function youtubeCover(src: string, width: number): string | null {
  const match = YOUTUBE_COVER.exec(src);
  return match ? `/api/trailer-cover/${match[1]}/${match[2]}?w=${width}` : null;
}

export default function imageLoader({ src, width }: { src: string; width: number }) {
  // Local files (and anything unexpected) load as they are; `w` keeps Next's width check happy.
  return tmdbSized(src, width) ?? youtubeCover(src, width) ?? `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
