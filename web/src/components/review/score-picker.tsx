"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type Props = {
  name?: string;
  value: number | null;
  onChange?: (score: number) => void;
  disabled?: boolean;
  /** Visible label; the group is announced by it. */
  label?: string;
};

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * A Score from 1 to 10 as a native radio group (Figma: ScorePicker): arrow keys move between
 * options, and each option is announced as "Score 7 of 10". One row of 32×40 targets that wraps
 * to two rows of five on narrow screens.
 */
export function ScorePicker({ name = "score", value, onChange, disabled, label }: Props) {
  const t = useTranslations("ScorePicker");
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-2 text-sm text-muted-foreground">{label ?? t("label")}</legend>
      <div className="grid grid-cols-5 gap-1 min-[360px]:flex min-[360px]:flex-wrap">
        {SCORES.map((score) => {
          const id = `${name}-${score}`;
          const checked = value === score;
          return (
            <label key={score} htmlFor={id} className="relative">
              <input
                id={id}
                type="radio"
                name={name}
                value={score}
                checked={checked}
                onChange={() => onChange?.(score)}
                aria-label={t("option", { score })}
                className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-10 min-w-8 items-center justify-center rounded-full border font-semibold tabular-nums",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                  "peer-disabled:opacity-50",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-secondary",
                )}
              >
                {score}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
