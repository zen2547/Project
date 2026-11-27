import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useId } from "react";
import type { StreamingLink } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { asLocale } from "@/lib/locale";
import { groupStreamingLinks, type WatchItem } from "@/lib/streaming";
import { cn } from "@/lib/utils";

type Props = {
  /** The Movie's title in the page's language (used in each link's name). */
  title: string;
  links: StreamingLink[];
  /** When the Import last read the where-to-watch data; null → no "Updated" line. */
  checkedAt: string | null;
  /** The signed-in Member's My Services (empty for a Guest). */
  mineIds?: readonly number[];
};

/**
 * SPEC-where-to-watch → Web: Streaming Links by Access, each a row of logos with the name under it.
 * A service in the Member's My Services is ringed in gold and listed first. The plain version
 * (no `mineIds`) is the Suspense fallback while the session is read.
 */
export function WhereToWatch({ title, links, checkedAt, mineIds = [] }: Props) {
  const t = useTranslations("WhereToWatch");
  const locale = asLocale(useLocale());
  const mineHintId = useId();
  const groups = groupStreamingLinks(links, mineIds);
  if (groups.length === 0) return null;
  const hasMine = groups.some((g) => g.items.some((i) => i.mine));

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-2.5">
          <h3 className="text-sm font-medium text-muted-foreground">{t(group.key)}</h3>
          <ul className="flex flex-wrap gap-x-3 gap-y-4">
            {group.items.map((item) => (
              <li key={item.service.id}>
                <ServiceLink item={item} title={title} hintId={mineHintId} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {hasMine && (
        <span id={mineHintId} className="sr-only">
          {t("mine")}
        </span>
      )}
      {checkedAt && (
        <p className="text-xs text-muted-foreground">{t("updated", { date: formatDate(checkedAt, locale) })}</p>
      )}
    </div>
  );
}

const OFFER_KEY = { rent: "rent", buy: "buy", rentBuy: "rentAndBuy" } as const;

function ServiceLink({
  item,
  title,
  hintId,
}: {
  item: WatchItem;
  title: string;
  hintId: string;
}) {
  const t = useTranslations("WhereToWatch");
  const { service } = item;
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("searchOn", { title, service: service.name })}
      aria-describedby={item.mine ? hintId : undefined}
      className="group flex w-20 flex-col items-center gap-1.5 rounded-md text-center text-xs outline-offset-4"
    >
      <span
        className={cn(
          "relative flex size-14 items-center justify-center overflow-hidden rounded-lg bg-secondary text-lg font-semibold text-muted-foreground transition-[box-shadow,scale] duration-200 group-hover:scale-105",
          item.mine ? "ring-2 ring-gold ring-offset-2 ring-offset-background" : "ring-1 ring-border",
        )}
        data-mine={item.mine ? "true" : undefined}
      >
        {service.logoUrl ? (
          <Image src={service.logoUrl} alt="" width={56} height={56} sizes="56px" className="size-full object-cover" />
        ) : (
          <span aria-hidden="true">{service.name.trim().charAt(0).toUpperCase()}</span>
        )}
      </span>
      <span className="line-clamp-2 leading-4 font-medium break-words group-hover:text-gold-text">{service.name}</span>
      {item.offer && <span className="leading-4 text-muted-foreground">{t(OFFER_KEY[item.offer])}</span>}
    </a>
  );
}
