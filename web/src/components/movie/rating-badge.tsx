import { StarIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type CommunityRating = { average: number; count: number } | null;

/**
 * The Community Rating: Lumen Members' Scores only. "No ratings yet" when there are none,
 * never 0. The star is decorative; screen readers hear "8.7 out of 10".
 */
export function RatingBadge({
  rating,
  size = "sm",
  onImage = false,
  className,
}: {
  rating: CommunityRating;
  size?: "sm" | "lg";
  /** On a dark image scrim: secondary text turns white/75 instead of the theme's muted colour. */
  onImage?: boolean;
  className?: string;
}) {
  const t = useTranslations("RatingBadge");
  const muted = onImage ? "text-white/75" : "text-muted-foreground";
  if (!rating) {
    return (
      <span className={cn(muted, size === "sm" ? "text-xs" : "text-sm", className)}>{t("none")}</span>
    );
  }
  const value = rating.average.toFixed(1);
  if (size === "sm") {
    return (
      <span className={cn("inline-flex items-center gap-1 text-xs font-semibold tabular-nums", className)}>
        <StarIcon className="size-3 fill-gold text-gold" aria-hidden="true" />
        <span aria-hidden="true">{value}</span>
        <span className="sr-only">{t("srSmall", { value })}</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <StarIcon className="size-5 fill-gold text-gold" aria-hidden="true" />
      <span className="font-heading text-xl font-bold tabular-nums" aria-hidden="true">
        {value}
      </span>
      <span className={cn("text-sm", muted)} aria-hidden="true">
        {t("summary", { count: rating.count })}
      </span>
      <span className="sr-only">
        {t("srLarge", { value, count: rating.count })}
      </span>
    </span>
  );
}
