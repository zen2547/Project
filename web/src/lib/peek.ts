import type { StreamingLink } from "@/lib/api/types";
import type { CommunityRating } from "@/components/movie/rating-badge";

// The Home hover peek (docs/web/SPEC-web-motion.md, 6): what it loads and where it sits.

/** Pointer timings, in ms: rest on a card, move to a neighbour while open, leave before closing. */
export const PEEK_DELAYS = { open: 400, switch: 120, close: 140 } as const;

export type PeekAccess = "INCLUDED" | "FREE";

/** What the peek needs beyond the row's card data. Ready-made strings: the client only lays them out. */
export type PeekData =
  | {
      ok: true;
      /** photos[0], else null (the header then keeps the poster). */
      backdropUrl: string | null;
      year: number;
      certification: string;
      runtime: string;
      genres: string[];
      rating: CommunityRating;
      /** Signed in: the Watchlist button works; a Guest gets a Sign in link. */
      member: boolean;
      inWatchlist: boolean;
      /** A Member's best My Services link, or a Guest's first Included/Free one; null if none. */
      ready: { service: string; access: PeekAccess } | null;
    }
  | { ok: false };

const ACCESS_ORDER: PeekAccess[] = ["INCLUDED", "FREE"];

/**
 * The peek's "ready" line. A Member's own services only (Included before Free); a Guest has no
 * services, so they see the first Included or Free one. Rent and Buy never count as ready.
 */
export function pickReadyLink(
  links: StreamingLink[],
  member: boolean,
  myServiceIds: readonly number[],
): { service: string; access: PeekAccess } | null {
  const mine = new Set(myServiceIds);
  for (const access of ACCESS_ORDER) {
    const link = links.find((l) => l.access === access && (!member || mine.has(l.service.id)));
    if (link) return { service: link.service.name, access };
  }
  return null;
}

export type PeekPlacement = {
  /** Relative to the row section. */
  left: number;
  top: number;
  width: number;
  /** Where the card's centre sits inside the peek: the point the open animation grows from. */
  originX: number;
  /** The card's width over the peek's: the scale the open animation starts at. */
  fromScale: number;
};

const MIN_WIDTH = 280;
const MAX_WIDTH = 340;
const GROWTH = 1.75;
/** The peek starts a little above the card so its header sits over the poster. */
const RISE = 12;

/**
 * About 1.75x the card, 280 to 340px, centred on the card and kept inside the row, so the first
 * and last cards open inward. All numbers are relative to the row section.
 */
export function peekPlacement(
  card: { left: number; width: number; top: number },
  row: { width: number },
): PeekPlacement {
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, card.width * GROWTH));
  const centre = card.left + card.width / 2;
  const left = Math.max(0, Math.min(centre - width / 2, row.width - width));
  return {
    left,
    top: card.top - RISE,
    width,
    originX: Math.min(width, Math.max(0, centre - left)),
    fromScale: Math.min(1, card.width / width),
  };
}
