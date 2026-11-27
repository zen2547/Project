import type { Metadata } from "next";
import { LibraryPage } from "../library-page";

export const metadata: Metadata = { title: "My Watchlist" };

export default function WatchlistPage({ searchParams }: PageProps<"/[locale]/me/watchlist">) {
  return <LibraryPage list="watchlist" searchParams={searchParams} />;
}
