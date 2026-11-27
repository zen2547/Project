import { act, fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";

// SPEC-web-motion: the motion wrappers. GSAP and Lenis are mocked; these tests check the decisions
// (reduced motion, body lock, fine pointer, transition names), not the animation itself.

type Spy = ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
const lenisInstances: { stop: Spy; start: Spy; destroy: Spy; scrollTo: Spy; on: Spy; raf: Spy }[] = [];

vi.mock("lenis", () => ({
  default: class {
    stop = vi.fn<(...args: unknown[]) => void>();
    start = vi.fn<(...args: unknown[]) => void>();
    destroy = vi.fn<(...args: unknown[]) => void>();
    scrollTo = vi.fn<(...args: unknown[]) => void>();
    on = vi.fn<(...args: unknown[]) => void>();
    raf = vi.fn<(...args: unknown[]) => void>();
    constructor() {
      lenisInstances.push(this);
    }
  },
}));
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/movies/1",
}));

let reduced = false;
const listeners = new Set<() => void>();
function mockMatchMedia() {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduce") ? reduced : false,
    media: query,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  })) as unknown as typeof window.matchMedia;
}

const { SmoothScroll } = await import("./smooth-scroll");
const { Reveal } = await import("./reveal");
const { TiltPoster } = await import("./tilt-poster");
const { CardTransitionLink } = await import("./card-transition-link");

beforeEach(() => {
  lenisInstances.length = 0;
  listeners.clear();
  reduced = false;
  mockMatchMedia();
  document.body.removeAttribute("data-scroll-locked");
});

describe("SmoothScroll", () => {
  it("starts Lenis normally", () => {
    render(<SmoothScroll />);
    expect(lenisInstances).toHaveLength(1);
  });

  it("does not start Lenis under reduced motion", () => {
    reduced = true;
    render(<SmoothScroll />);
    expect(lenisInstances).toHaveLength(0);
  });

  it("stops while the body is scroll-locked and starts again after", async () => {
    render(<SmoothScroll />);
    const lenis = lenisInstances[0];
    await act(async () => {
      document.body.setAttribute("data-scroll-locked", "1");
      await Promise.resolve();
    });
    expect(lenis.stop).toHaveBeenCalled();
    lenis.start.mockClear();
    await act(async () => {
      document.body.removeAttribute("data-scroll-locked");
      await Promise.resolve();
    });
    expect(lenis.start).toHaveBeenCalled();
  });

  it("scrolls same-page #links through Lenis", () => {
    window.history.replaceState(null, "", "/");
    render(
      <>
        <SmoothScroll />
        <h2 id="trailer">Trailer</h2>
        {/* oxlint-disable-next-line next/no-html-link-for-pages */}
        <a href="/#trailer">go</a>
      </>,
    );
    fireEvent.click(screen.getByRole("link", { name: "go" }));
    expect(lenisInstances[0].scrollTo).toHaveBeenCalledWith(document.getElementById("trailer"));
  });
});

describe("Reveal", () => {
  it("renders its children visible, with no opacity in the markup", () => {
    render(
      <Reveal aria-label="Cast">
        <h2>Cast</h2>
        <p>Anyone</p>
      </Reveal>,
    );
    expect(screen.getByText("Anyone")).toBeVisible();
    expect(document.querySelector("section")?.outerHTML).not.toMatch(/opacity/);
  });

  it("does not animate under reduced motion", () => {
    reduced = true;
    mockMatchMedia();
    render(
      <Reveal aria-label="Cast">
        <h2>Cast</h2>
        <p>Anyone</p>
      </Reveal>,
    );
    expect(screen.getByText("Anyone").getAttribute("style")).toBeNull();
  });
});

describe("TiltPoster", () => {
  it("renders the poster and stays inert without a fine pointer", () => {
    render(
      <TiltPoster>
        <div>poster</div>
      </TiltPoster>,
    );
    const root = screen.getByTestId("tilt-poster");
    expect(screen.getByText("poster")).toBeInTheDocument();
    fireEvent.pointerMove(root, { clientX: 10, clientY: 10 });
    expect(root.firstElementChild?.getAttribute("style")).toBeNull();
  });
});

describe("CardTransitionLink", () => {
  const withApi = () => {
    // Runs the update at once, like the browser does after its "before" snapshot.
    const start = vi.fn<(arg: { update: () => Promise<void> }) => void>((arg) => void arg.update());
    (document as { startViewTransition?: unknown }).startViewTransition = start;
    return start;
  };
  const card = (
    <CardTransitionLink movieId={7} href="/movies/7">
      <div data-vt-poster="">poster</div>
      <span data-vt-title="">Title</span>
    </CardTransitionLink>
  );

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete (document as { startViewTransition?: unknown }).startViewTransition;
  });

  it("names the clicked card's poster and title, starts the transition, then clears the names", () => {
    const start = withApi();
    // The held click is replayed on the link inside the transition's update callback.
    const replay = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(card);
    const poster = screen.getByText("poster");
    const title = screen.getByText("Title");
    const notPrevented = fireEvent.click(screen.getByRole("link"));
    expect(notPrevented).toBe(false);
    expect(poster.style.viewTransitionName).toBe("poster-7");
    expect(title.style.viewTransitionName).toBe("title-7");
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ["movie-open"] }));
    expect(replay).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(poster.style.viewTransitionName).toBe("");
    expect(title.style.viewTransitionName).toBe("");
  });

  it("names the card inside the nearest data-vt-card when the link is elsewhere in it", () => {
    withApi();
    render(
      <li data-vt-card="">
        <div data-vt-poster="">poster</div>
        <CardTransitionLink movieId={3} href="/movies/3" data-vt-title="">
          Title
        </CardTransitionLink>
      </li>,
    );
    fireEvent.click(screen.getByRole("link"));
    expect(screen.getByText("poster").style.viewTransitionName).toBe("poster-3");
    expect(screen.getByRole("link").style.viewTransitionName).toBe("title-3");
  });

  it("is a plain link without the View Transitions API: nothing named, no preventDefault", () => {
    render(card);
    const notPrevented = fireEvent.click(screen.getByRole("link"));
    expect(notPrevented).toBe(true);
    expect(screen.getByText("poster").style.viewTransitionName).toBe("");
  });

  it("is a plain link under reduced motion", () => {
    const start = withApi();
    reduced = true;
    render(card);
    fireEvent.click(screen.getByRole("link"));
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByText("poster").style.viewTransitionName).toBe("");
  });

  it("leaves a modified click (new tab) alone", () => {
    const start = withApi();
    render(card);
    fireEvent.click(screen.getByRole("link"), { ctrlKey: true });
    expect(start).not.toHaveBeenCalled();
  });
});
