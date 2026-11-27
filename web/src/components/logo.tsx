import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * The Lumen mark: a lens ring with a four-point glint of light (the glint doubles as the star of a
 * Score). Gold ring, glint in the text colour, so it follows the theme. Decorative: the name is
 * always next to it or in an aria-label. Same drawing as app/icon.svg (the favicon).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("shrink-0", className)}>
      <circle cx="16" cy="16" r="11.5" fill="none" className="stroke-gold" strokeWidth="3.2" />
      <circle cx="16" cy="16" r="6" fill="none" className="stroke-gold" strokeWidth="1.6" opacity="0.45" />
      <path
        className="fill-foreground"
        d="M21.5 5.2Q21.5 10.5 26.8 10.5Q21.5 10.5 21.5 15.8Q21.5 10.5 16.2 10.5Q21.5 10.5 21.5 5.2Z"
      />
    </svg>
  );
}

/** Mark + "lumen" wordmark (Archivo 700, lowercase). On hover the lens turns and the glint moves. */
export function Logo({ className }: { className?: string }) {
  const t = useTranslations("Logo");
  return (
    <Link
      href="/"
      aria-label={t("homeAriaLabel")}
      className={cn(
        "group inline-flex items-center gap-2 rounded-sm font-heading text-[22px] leading-none font-bold tracking-[-0.03em]",
        className,
      )}
    >
      <LogoMark className="size-7 transition-[rotate] duration-500 ease-(--ease-out-expo) motion-safe:group-hover:rotate-[30deg]" />
      lumen
    </Link>
  );
}

export const SLOGAN = "Lights. Camera. Your take.";
