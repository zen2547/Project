import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicApi, unwrap } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import type { FilmographyEntry, PersonPage } from "@/lib/api/types";

// Person page data (docs/web/SPEC-web-people.md). Public, so cached for everyone.

/** `[id]` must be a positive integer: "abc", "0", "1.5" and "-2" are not Person ids (rule 1). */
export function parsePersonId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

/** The Person with their filmography, or `null` when the API answers 404. */
export async function getPerson(id: number): Promise<PersonPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`person-${id}`);
  try {
    return await unwrap(publicApi.GET("/people/{id}", { params: { path: { id } } }));
  } catch (error) {
    if (isApiError(error, "not-found")) return null;
    throw error;
  }
}

export type FilmographyRole = FilmographyEntry["role"];

export type FilmographySection = {
  role: FilmographyRole;
  heading: string;
  entries: FilmographyEntry[];
};

const SECTIONS: { role: FilmographyRole; heading: string }[] = [
  { role: "DIRECTOR", heading: "Director" },
  { role: "WRITER", heading: "Writer" },
  { role: "CAST", heading: "Cast" },
];

/**
 * One section per role that has Credits, Director → Writer → Cast, newest Movie first
 * (title A–Z on the same year). Each Credit is one entry, so someone who directed AND wrote a Movie
 * shows it in both sections (rule 2).
 */
export function groupFilmography(filmography: FilmographyEntry[]): FilmographySection[] {
  return SECTIONS.map(({ role, heading }) => ({
    role,
    heading,
    entries: filmography
      .filter((entry) => entry.role === role)
      .toSorted(
        (a, b) => b.movie.releaseYear - a.movie.releaseYear || a.movie.title.localeCompare(b.movie.title),
      ),
  })).filter((section) => section.entries.length > 0);
}

/** "Christopher Nolan" → "CN"; one word → its first letter. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}
