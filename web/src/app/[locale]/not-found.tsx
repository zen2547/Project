import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-8">
      <EmptyState title="We couldn't find that page" action={{ href: "/movies", label: "Browse Movies" }}>
        The link may be old, or the Movie was removed from the catalogue.
      </EmptyState>
      <p className="mt-4 text-center">
        <Link href="/" className="text-gold-text underline underline-offset-2">
          Go to Home
        </Link>
      </p>
    </div>
  );
}
