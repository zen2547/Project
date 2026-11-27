import type { Metadata } from "next";
import { LibraryPage } from "../library-page";

export const metadata: Metadata = { title: "My Watched" };

export default function WatchedPage({ searchParams }: PageProps<"/[locale]/me/watched">) {
  return <LibraryPage list="watched" searchParams={searchParams} />;
}
