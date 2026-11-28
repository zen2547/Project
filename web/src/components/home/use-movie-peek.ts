"use client";

import { useLocale } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { getMoviePeek } from "@/lib/data/peek-actions";
import { PEEK_DELAYS, peekPlacement, type PeekData, type PeekPlacement } from "@/lib/peek";

// The hover peek's state machine (SPEC-web-motion, 6). One per row. Cards are marked
// data-peek-card (with data-movie-id) and the open peek data-peek-root; everything is wired from
// the row section through event delegation, so the peek (a child of the section, outside the
// scroller) counts as part of the row.

export type OpenPeek = { id: number; phase: "open" | "closing"; placement: PeekPlacement };

const CARD = "[data-peek-card]";
const ROOT = "[data-peek-root]";
const TABBABLE = "a[href], button:not([disabled])";

const cardOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(CARD) : null;
const inPeek = (target: EventTarget | null) => target instanceof Element && target.closest(ROOT) !== null;
const finePointer = () =>
  typeof window.matchMedia === "function" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function useMoviePeek(sectionRef: RefObject<HTMLElement | null>) {
  const locale = useLocale();
  const [open, setOpen] = useState<OpenPeek | null>(null);
  const openRef = useRef<OpenPeek | null>(null);
  const cardEl = useRef<HTMLElement | null>(null);
  const pending = useRef<{ id: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viaKeyboard = useRef(false);
  const noFocusOpen = useRef(false);
  const [cache, setCache] = useState<ReadonlyMap<number, PeekData>>(() => new Map());

  const update = useCallback((next: OpenPeek | null) => {
    openRef.current = next;
    setOpen(next);
  }, []);

  const clearPending = () => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  };
  const clearClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };

  const place = (card: HTMLElement): PeekPlacement | null => {
    const section = sectionRef.current;
    if (!section) return null;
    const c = card.getBoundingClientRect();
    const s = section.getBoundingClientRect();
    return peekPlacement({ left: c.left - s.left, width: c.width, top: c.top - s.top }, { width: s.width });
  };

  const show = (card: HTMLElement, keyboard: boolean) => {
    const placement = place(card);
    const id = Number(card.dataset.movieId);
    if (!placement || !Number.isFinite(id)) return;
    clearPending();
    clearClose();
    cardEl.current = card;
    viaKeyboard.current = keyboard;
    update({ id, phase: "open", placement });
  };

  /** Starts the closing animation (the peek calls `finishClose` when it is gone). */
  const close = () => {
    clearPending();
    clearClose();
    const current = openRef.current;
    if (current?.phase === "open") update({ ...current, phase: "closing" });
  };
  const scheduleClose = () => {
    clearPending();
    if (!openRef.current || closeTimer.current) return;
    closeTimer.current = setTimeout(close, PEEK_DELAYS.close);
  };
  const finishClose = useCallback(
    (id: number) => {
      if (openRef.current?.id === id && openRef.current.phase === "closing") update(null);
    },
    [update],
  );

  const hoverCard = (card: HTMLElement) => {
    clearClose();
    const id = Number(card.dataset.movieId);
    const current = openRef.current;
    if (current?.phase === "open" && current.id === id) {
      clearPending();
      return;
    }
    // Still the same card: moving between its children must not restart the wait.
    if (pending.current?.id === id) return;
    clearPending();
    const delay = current ? PEEK_DELAYS.switch : PEEK_DELAYS.open;
    pending.current = { id, timer: setTimeout(() => show(card, false), delay) };
  };

  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !finePointer()) return;
    const card = cardOf(event.target);
    if (card) return hoverCard(card);
    if (inPeek(event.target)) {
      clearClose();
      clearPending();
      return;
    }
    scheduleClose();
  };
  const onPointerLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    scheduleClose();
  };

  const onFocus = (event: FocusEvent) => {
    const card = cardOf(event.target);
    if (card) {
      clearClose();
      if (noFocusOpen.current) return;
      // Keyboard focus only: a mouse press on a card is about to navigate anyway.
      if (event.target instanceof Element && event.target.matches(":focus-visible")) show(card, true);
      return;
    }
    if (inPeek(event.target)) {
      clearClose();
      return;
    }
    scheduleClose();
  };
  const onBlur = (event: FocusEvent) => {
    const to = event.relatedTarget;
    if (cardOf(to) || inPeek(to)) return;
    scheduleClose();
  };

  /** Hovering opened it: the row scrolling out from under it closes it; keyboard: follow the card. */
  const onScroll = () => {
    const current = openRef.current;
    if (!current) return;
    if (!viaKeyboard.current || !cardEl.current) return close();
    const placement = place(cardEl.current);
    if (placement) update({ ...current, placement });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const current = openRef.current;
    if (!current) return;
    const root = sectionRef.current?.querySelector<HTMLElement>(ROOT);
    const card = cardEl.current;
    if (event.key === "Escape") {
      event.preventDefault();
      noFocusOpen.current = true;
      card?.querySelector<HTMLElement>("a")?.focus();
      noFocusOpen.current = false;
      close();
      return;
    }
    if (event.key !== "Tab" || !root || !card) return;
    const tabbables = Array.from(root.querySelectorAll<HTMLElement>(TABBABLE));
    const first = tabbables[0];
    const last = tabbables[tabbables.length - 1];
    const active = document.activeElement;
    if (!event.shiftKey && cardOf(active) === card && first) {
      // The peek lives outside the scroller, so Tab goes into it by hand.
      event.preventDefault();
      first.focus();
    } else if (!event.shiftKey && active === last) {
      const next = card.nextElementSibling?.querySelector<HTMLElement>("a");
      if (next) {
        event.preventDefault();
        next.focus();
      }
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      noFocusOpen.current = true;
      card.querySelector<HTMLElement>("a")?.focus();
      noFocusOpen.current = false;
    }
  };

  // Load the details when a peek opens: what we have is shown at once, then refreshed (the
  // Watchlist state can change elsewhere).
  const openId = open?.phase === "open" ? open.id : null;
  useEffect(() => {
    if (openId === null) return;
    let cancelled = false;
    getMoviePeek(openId, locale)
      .then((data) => {
        if (!cancelled) setCache((prev) => new Map(prev).set(openId, data));
      })
      .catch(() => {
        if (!cancelled) setCache((prev) => new Map(prev).set(openId, { ok: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [openId, locale]);

  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current.timer);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const setCached = (id: number, patch: Partial<Extract<PeekData, { ok: true }>>) =>
    setCache((prev) => {
      const data = prev.get(id);
      return data?.ok ? new Map(prev).set(id, { ...data, ...patch }) : prev;
    });

  return {
    open,
    data: open ? (cache.get(open.id) ?? null) : null,
    setCached,
    finishClose,
    close,
    handlers: { onPointerOver, onPointerLeave, onFocus, onBlur, onKeyDown },
    onScroll,
  };
}
