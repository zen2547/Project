import type { Metadata } from "next";
import { Suspense } from "react";
import { PersonContent } from "@/components/people/person-content";
import { PersonSkeleton } from "@/components/people/person-view";
import { getPerson, parsePersonId } from "@/lib/data/people";

// /people/[id]: who a Person is and every Movie they have a Credit on (docs/web/SPEC-web-people.md).

export async function generateMetadata({ params }: PageProps<"/[locale]/people/[id]">): Promise<Metadata> {
  const id = parsePersonId((await params).id);
  // The title is a nice-to-have: if the API is down, the page body shows the error, not the <title>.
  const person = id === null ? null : await getPerson(id).catch(() => null);
  return { title: person?.name ?? "Person" };
}

export default function PersonRoute({ params }: PageProps<"/[locale]/people/[id]">) {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-6 md:py-12 xl:px-8">
      <Suspense fallback={<PersonSkeleton />}>
        <PersonContent params={params} />
      </Suspense>
    </div>
  );
}
