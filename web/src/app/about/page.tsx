import type { Metadata } from "next";
import { SLOGAN } from "@/components/logo";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <article className="mx-auto w-full max-w-[65ch] px-4 py-12 md:px-0">
      <h1 className="mb-2 text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">About Lumen</h1>
      <p className="mb-6 font-heading text-lg text-gold-text">{SLOGAN}</p>
      <div className="space-y-4 text-base leading-6">
        <p>
          Lumen is a catalogue of Movies where Members post Reviews: a Score from 1 to 10 and an optional
          Comment. The Community Rating on each Movie is the average of those Scores, from Lumen Members only.
        </p>
        <p>Movie and People data comes from TMDB.</p>
        <p className="text-muted-foreground">
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </div>
    </article>
  );
}
