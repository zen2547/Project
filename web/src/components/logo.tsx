import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="font-heading text-xl font-bold tracking-tight" aria-label="ReelRate home">
      Reel<span className="text-gold-text">Rate</span>
    </Link>
  );
}
