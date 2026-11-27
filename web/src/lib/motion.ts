import gsap from "gsap";

/** Media queries the motion layer reacts to (docs/web/SPEC-web-motion.md, rule 2). */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const FINE_POINTER = `(hover: hover) and (pointer: fine) and ${MOTION_OK}`;

const hasMatchMedia = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

export function prefersReducedMotion() {
  return hasMatchMedia() && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Runs `setup` only while `query` matches (and again if it starts matching later); everything GSAP
 * made inside is reverted when it stops matching or when the returned cleanup runs. Without
 * matchMedia (tests, ancient browsers) nothing runs, so nothing moves.
 */
export function whenMatches(query: string, setup: () => void | (() => void)): () => void {
  if (!hasMatchMedia()) return () => {};
  const mm = gsap.matchMedia();
  mm.add(query, setup);
  return () => mm.revert();
}
