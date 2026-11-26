import { notFound } from "next/navigation";
import { getPerson, parsePersonId } from "@/lib/data/people";
import { PersonView } from "./person-view";

// The data part of /people/[id], rendered inside <Suspense>. `params` is awaited here, not in the
// page, so the page shell (and its Skeleton) can stream first, and `next build` never calls the API.
export async function PersonContent({ params }: { params: Promise<{ id: string }> }) {
  const id = parsePersonId((await params).id);
  if (id === null) notFound();

  const person = await getPerson(id);
  if (!person) notFound();

  return <PersonView person={person} />;
}
