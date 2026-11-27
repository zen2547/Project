"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { StreamingServiceRef } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { setMyServices } from "./actions";

type Props = { services: StreamingServiceRef[]; initialIds: number[] };

/**
 * SPEC-where-to-watch → My Services: every Streaming Service is a toggle chip. A click saves at
 * once (the chip flips first); if the save fails the chip flips back and a toast says so.
 */
export function MyServicesCard({ services, initialIds }: Props) {
  const t = useTranslations("MyServices");
  const [selected, setSelected] = useState<number[]>(initialIds);
  // The latest selection, so two quick clicks send the whole set each time.
  const latest = useRef<number[]>(initialIds);

  const apply = (next: number[]) => {
    latest.current = next;
    setSelected(next);
  };

  const toggle = async (id: number) => {
    const wasOn = latest.current.includes(id);
    apply(wasOn ? latest.current.filter((x) => x !== id) : [...latest.current, id]);
    const result = await setMyServices(latest.current);
    if (!result.ok) {
      // Undo just this chip; any other chip clicked meanwhile stays as it is.
      apply(wasOn ? [...latest.current, id] : latest.current.filter((x) => x !== id));
      toast.error(t(result.reason === "signed-out" ? "signedOut" : "saveFailed"));
    }
  };

  return (
    <section aria-labelledby="my-apps" className="rounded-lg border border-border bg-card p-4 md:p-6">
      <h2 id="my-apps" className="text-xl font-semibold">
        {t("title")}
      </h2>
      <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">{t("hint")}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {services.map((service) => {
          const on = selected.includes(service.id);
          return (
            <li key={service.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(service.id)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border py-1.5 pr-4 pl-2 text-sm font-medium transition-[background-color,border-color,box-shadow] duration-200 outline-offset-2",
                  on
                    ? "border-gold bg-gold/15 ring-1 ring-gold"
                    : "border-border bg-secondary hover:border-input",
                )}
              >
                <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-background text-xs font-semibold text-muted-foreground">
                  {service.logoUrl ? (
                    <Image src={service.logoUrl} alt="" width={28} height={28} sizes="28px" className="size-full object-cover" />
                  ) : (
                    <span aria-hidden="true">{service.name.trim().charAt(0).toUpperCase()}</span>
                  )}
                </span>
                {service.name}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
