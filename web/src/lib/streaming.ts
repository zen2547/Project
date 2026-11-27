import type { StreamingLink, StreamingServiceRef as ServiceRef } from "@/lib/api/types";


export type WatchGroupKey = "included" | "free" | "rentBuy";
/** How a service in the "Rent or buy" row offers the Movie. */
export type WatchOffer = "rent" | "buy" | "rentBuy";

export type WatchItem = {
  service: ServiceRef;
  url: string;
  /** Only in the "Rent or buy" row. */
  offer: WatchOffer | null;
  /** The service is in the signed-in Member's My Services. */
  mine: boolean;
};
export type WatchGroup = { key: WatchGroupKey; items: WatchItem[] };

const GROUP_OF = { INCLUDED: "included", FREE: "free", RENT: "rentBuy", BUY: "rentBuy" } as const;
const ORDER: WatchGroupKey[] = ["included", "free", "rentBuy"];

/**
 * SPEC-where-to-watch → Web: Streaming Links grouped Included → Free → "Rent or buy". A service
 * that both rents and sells a Movie shows once in the last group. Inside a group the Member's own
 * services come first; the API's order (by name) is kept otherwise. Empty groups are left out.
 */
export function groupStreamingLinks(links: StreamingLink[], myServiceIds: readonly number[] = []): WatchGroup[] {
  const mine = new Set(myServiceIds);
  const groups = new Map<WatchGroupKey, Map<number, WatchItem>>(ORDER.map((key) => [key, new Map()]));
  for (const link of links) {
    const key = GROUP_OF[link.access];
    const items = groups.get(key)!;
    const offer: WatchOffer | null = key === "rentBuy" ? (link.access === "RENT" ? "rent" : "buy") : null;
    const existing = items.get(link.service.id);
    if (existing) {
      if (existing.offer && existing.offer !== offer) existing.offer = "rentBuy";
      continue;
    }
    items.set(link.service.id, { service: link.service, url: link.url, offer, mine: mine.has(link.service.id) });
  }
  return ORDER.flatMap((key) => {
    const items = [...groups.get(key)!.values()];
    if (items.length === 0) return [];
    // Array.sort is stable: the Member's services move up, the rest keep their order.
    return [{ key, items: items.sort((a, b) => Number(b.mine) - Number(a.mine)) }];
  });
}
