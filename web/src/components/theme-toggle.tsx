"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

// The theme is only known in the browser, so render a neutral button until hydrated.
const subscribe = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

export function ThemeToggle() {
  const t = useTranslations("ThemeToggle");
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const isDark = !hydrated || resolvedTheme !== "light";
  const next = isDark ? "light" : "dark";

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={t(next === "light" ? "toLight" : "toDark")}
      onClick={() => setTheme(next)}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
