"use client"; // Error boundaries must be Client Components

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Next 16.4 passes `retry` (re-fetch and re-render the segment). No stack traces on screen.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("Error");
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-8">
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-destructive p-6">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("hint")}</p>
        <Button variant="secondary" onClick={() => retry()}>
          {t("retry")}
        </Button>
      </div>
    </div>
  );
}
