import { cacheLife } from "next/cache";

/**
 * The current year, cached for a day. Cache Components forbids reading the clock while
 * prerendering, so the Browse year check reads it through a cached function instead.
 */
export async function currentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}
