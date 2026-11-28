import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { StreamingLink } from "@/lib/api/types";
import { PEEK_DELAYS, peekPlacement, pickReadyLink, type PeekData } from "@/lib/peek";

// SPEC-web-motion, 6: the Home hover peek. The server action, router and actions are mocked; the
// motion libraries stay inert (the matchMedia stub matches the fine pointer, not "no-preference"),
// so the peek appears and disappears without animation, as under reduced motion.

const getMoviePeek = vi.fn<(id: number, locale: string) => Promise<PeekData>>();
const setInWatchlist = vi.fn<(id: number, on: boolean) => Promise<{ ok: true } | { ok: false; reason: string }>>();
const push = vi.fn<(href: string) => void>();
const toastError = vi.fn<(message: string) => void>();

vi.mock("@/lib/data/peek-actions", () => ({ getMoviePeek }));
vi.mock("@/app/[locale]/movies/[id]/actions", () => ({ setInWatchlist }));
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m) } }));
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/",
  useRouter: () => ({ push }),
}));

const { MovieRow } = await import("./movie-row");

const movies = [1, 2, 3].map((id) => ({
  id,
  title: `Film ${id}`,
  releaseYear: 2000 + id,
  posterUrl: null,
  communityRating: null,
}));

const memberData: PeekData = {
  ok: true,
  backdropUrl: null,
  year: 2001,
  certification: "PG-13",
  runtime: "2h 28m",
  genres: ["Action", "Sci-Fi"],
  rating: { average: 8.5, count: 3 },
  member: true,
  inWatchlist: false,
  ready: { service: "Netflix", access: "INCLUDED" },
};

function stubMatchMedia(fine: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: fine && query.includes("hover: hover"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const cardLi = (id: number) => document.querySelector<HTMLElement>(`[data-peek-card][data-movie-id="${id}"]`)!;
const hover = (id: number) => fireEvent.pointerOver(cardLi(id).querySelector("a")!, { pointerType: "mouse" });
const peek = () => screen.queryByRole("group", { name: /^Quick look/ });
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const flush = () => act(async () => void (await Promise.resolve()));

function renderRow() {
  return render(<MovieRow title="Top rated" seeAllHref="/movies" movies={movies} />);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  stubMatchMedia(true);
  getMoviePeek.mockResolvedValue(memberData);
});
afterEach(() => vi.useRealTimers());

describe("peekPlacement", () => {
  const row = { width: 1200 };
  it("is about 1.75x the card, between 280 and 340px, centred on it", () => {
    const mid = peekPlacement({ left: 500, width: 190, top: 0 }, row);
    expect(mid.width).toBeCloseTo(332.5);
    expect(mid.left + mid.width / 2).toBeCloseTo(595);
    expect(peekPlacement({ left: 500, width: 100, top: 0 }, row).width).toBe(280);
    expect(peekPlacement({ left: 500, width: 300, top: 0 }, row).width).toBe(340);
  });
  it("opens inward at the row's edges", () => {
    const first = peekPlacement({ left: 0, width: 190, top: 0 }, row);
    expect(first.left).toBe(0);
    expect(first.originX).toBeCloseTo(95);
    const last = peekPlacement({ left: 1010, width: 190, top: 0 }, row);
    expect(last.left + last.width).toBe(1200);
    expect(last.originX).toBeGreaterThan(last.width / 2);
  });
  it("starts the open animation at the card's size", () => {
    expect(peekPlacement({ left: 500, width: 190, top: 40 }, row).fromScale).toBeCloseTo(190 / 332.5);
    expect(peekPlacement({ left: 0, width: 500, top: 40 }, row).fromScale).toBe(1);
  });
});

describe("pickReadyLink", () => {
  const link = (id: number, name: string, access: StreamingLink["access"]) =>
    ({ access, url: "https://example.test", service: { id, name, logoUrl: null } }) as StreamingLink;
  const links = [link(1, "Netflix", "INCLUDED"), link(2, "Tubi", "FREE"), link(3, "Apple TV", "RENT")];
  it("gives a Member their own Included service before a Free one, never Rent or Buy", () => {
    expect(pickReadyLink(links, true, [1, 2])).toEqual({ service: "Netflix", access: "INCLUDED" });
    expect(pickReadyLink(links, true, [2])).toEqual({ service: "Tubi", access: "FREE" });
    expect(pickReadyLink(links, true, [3])).toBeNull();
    expect(pickReadyLink(links, true, [])).toBeNull();
  });
  it("gives a Guest the first Included or Free service", () => {
    expect(pickReadyLink(links, false, [])).toEqual({ service: "Netflix", access: "INCLUDED" });
    expect(pickReadyLink([links[2]], false, [])).toBeNull();
  });
});

describe("MovieRow hover peek", () => {
  it("opens after the pointer rests 400ms on a card", async () => {
    renderRow();
    hover(1);
    advance(PEEK_DELAYS.open - 1);
    expect(peek()).toBeNull();
    advance(1);
    expect(peek()).toHaveAccessibleName("Quick look: Film 1");
    expect(screen.getByRole("heading", { name: "Film 1", level: 3 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Film 1" })).toHaveAttribute("href", "/movies/1");
    await flush();
    expect(getMoviePeek).toHaveBeenCalledWith(1, "en");
  });

  it("never opens while sweeping across the row", () => {
    renderRow();
    hover(1);
    advance(300);
    hover(2);
    advance(300);
    hover(3);
    advance(PEEK_DELAYS.open - 1);
    expect(peek()).toBeNull();
    advance(1);
    expect(peek()).toHaveAccessibleName("Quick look: Film 3");
  });

  it("does not restart the wait when the pointer moves inside the same card", () => {
    renderRow();
    hover(1);
    advance(300);
    fireEvent.pointerOver(cardLi(1).querySelector("span")!, { pointerType: "mouse" });
    advance(100);
    expect(peek()).not.toBeNull();
  });

  it("switches to a neighbour after 120ms", () => {
    renderRow();
    hover(1);
    advance(PEEK_DELAYS.open);
    hover(2);
    advance(PEEK_DELAYS.switch - 1);
    expect(peek()).toHaveAccessibleName("Quick look: Film 1");
    advance(1);
    expect(screen.getAllByRole("group", { name: /^Quick look/ })).toHaveLength(1);
    expect(peek()).toHaveAccessibleName("Quick look: Film 2");
  });

  it("closes after a 140ms grace, and the grace lets the pointer reach the peek", () => {
    const { container } = renderRow();
    hover(1);
    advance(PEEK_DELAYS.open);
    fireEvent.pointerLeave(container.querySelector("section")!, { pointerType: "mouse" });
    advance(PEEK_DELAYS.close - 1);
    expect(peek()).not.toBeNull();
    fireEvent.pointerOver(peek()!, { pointerType: "mouse" });
    advance(500);
    expect(peek()).not.toBeNull();
    fireEvent.pointerLeave(container.querySelector("section")!, { pointerType: "mouse" });
    advance(PEEK_DELAYS.close);
    expect(peek()).toBeNull();
  });

  it("stays shut for touch and for a coarse pointer", () => {
    renderRow();
    fireEvent.pointerOver(cardLi(1).querySelector("a")!, { pointerType: "touch" });
    advance(1000);
    expect(peek()).toBeNull();
    stubMatchMedia(false);
    hover(1);
    advance(1000);
    expect(peek()).toBeNull();
  });

  it("closes when the row scrolls under a hover-opened peek", () => {
    renderRow();
    hover(1);
    advance(PEEK_DELAYS.open);
    fireEvent.scroll(screen.getByTestId("movie-row-scroller"));
    expect(peek()).toBeNull();
  });
});

describe("MovieRow peek by keyboard", () => {
  beforeEach(() => vi.useRealTimers());

  it("opens at once on focus, Tab goes into it, and Tab leaves it for the next card", async () => {
    renderRow();
    await userEvent.tab(); // See all
    await userEvent.tab(); // card 1
    expect(peek()).toHaveAccessibleName("Quick look: Film 1");
    await screen.findByText("Ready on Netflix · Included");
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Watchlist" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Open Film 1" })).toHaveFocus();
    await userEvent.tab();
    expect(cardLi(2).querySelector("a")).toHaveFocus();
    expect(peek()).toHaveAccessibleName("Quick look: Film 2");
  });

  it("Escape closes it and returns focus to the card without reopening", async () => {
    renderRow();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab(); // into the peek
    expect(peek()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(peek()).toBeNull();
    expect(cardLi(1).querySelector("a")).toHaveFocus();
  });

  it("Shift+Tab from the peek's first button goes back to the card", async () => {
    renderRow();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab({ shift: true });
    expect(cardLi(1).querySelector("a")).toHaveFocus();
    expect(peek()).not.toBeNull();
  });
});

describe("peek content", () => {
  beforeEach(() => vi.useRealTimers());
  const open = async () => {
    renderRow();
    await userEvent.tab();
    await userEvent.tab();
  };

  it("a Member sees rating, facts, genres, the gold ready line and a working Watchlist toggle", async () => {
    setInWatchlist.mockResolvedValue({ ok: true });
    await open();
    const ready = await screen.findByText("Ready on Netflix · Included");
    expect(ready).toHaveClass("text-gold-text");
    expect(screen.getByText("2001 · PG-13 · 2h 28m")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Genres" })).toHaveTextContent("ActionSci-Fi");
    const button = screen.getByRole("button", { name: "Watchlist" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(screen.getByRole("button", { name: "In Watchlist" })).toHaveAttribute("aria-pressed", "true");
    expect(setInWatchlist).toHaveBeenCalledWith(1, true);
  });

  it("a failed toggle flips back with a toast", async () => {
    setInWatchlist.mockResolvedValue({ ok: false, reason: "failed" });
    await open();
    await userEvent.click(await screen.findByRole("button", { name: "Watchlist" }));
    expect(await screen.findByRole("button", { name: "Watchlist" })).toHaveAttribute("aria-pressed", "false");
    expect(toastError).toHaveBeenCalledWith("Couldn't update your Watchlist. Try again.");
  });

  it("a Member whose apps do not carry it sees 'Not on your apps'", async () => {
    getMoviePeek.mockResolvedValue({ ...memberData, ready: null });
    await open();
    expect(await screen.findByText("Not on your apps")).toBeInTheDocument();
  });

  it("a Guest gets a Sign in link instead of the toggle, and a plain availability line", async () => {
    getMoviePeek.mockResolvedValue({ ...memberData, member: false });
    await open();
    const signIn = await screen.findByRole("link", { name: "Sign in to add Film 1 to your Watchlist" });
    expect(signIn).toHaveAttribute("href", "/sign-in");
    expect(screen.queryByRole("button", { name: /Watchlist/ })).toBeNull();
    const line = screen.getByText("On Netflix · Included");
    expect(line).not.toHaveClass("text-gold-text");
  });

  it("is already open with a skeleton while the details load", async () => {
    getMoviePeek.mockReturnValue(new Promise(() => {}));
    await open();
    expect(peek()).not.toBeNull();
    expect(screen.getByRole("button", { name: "Watchlist" })).toBeDisabled();
    expect(document.querySelectorAll("[data-slot=skeleton]").length).toBeGreaterThan(0);
  });

  it("names the clicked peek's header image and title for the view transition", async () => {
    await open();
    const group = peek()!;
    expect(group).toHaveAttribute("data-vt-card");
    expect(group.querySelector("[data-vt-poster]")).not.toBeNull();
    expect(group.querySelector("[data-vt-title]")).toHaveTextContent("Film 1");
  });
});
