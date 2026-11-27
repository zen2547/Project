"use client";

import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";

// Bio clamped to 5 lines with "Read more" (SPEC-web-people.md → Layout). The button only shows
// when the text is really cut off; without JavaScript the text stays clamped.
export function PersonBio({ text }: { text: string }) {
  const t = useTranslations("Person");
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !expanded) setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [text, expanded]);

  return (
    <>
      <p
        id="person-bio"
        ref={ref}
        className={`whitespace-pre-line text-base leading-6 ${expanded ? "" : "line-clamp-5"}`}
      >
        {text}
      </p>
      {(overflows || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="person-bio"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-11 self-start text-sm font-medium text-gold-text hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {expanded ? t("showLess") : t("readMore")}
        </button>
      )}
    </>
  );
}
