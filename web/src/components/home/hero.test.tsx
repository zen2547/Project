import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HeroMovie } from "@/lib/data/hero";
import { HomeHero } from "./hero";

const movie = (id: number, extra: Partial<HeroMovie> = {}): HeroMovie => ({
  id,
  title: `Movie ${id}`,
  releaseYear: 2000 + id,
  posterUrl: null,
  backdropUrl: null,
  genre: "Drama",
  communityRating: { average: 8, count: 2 },
  hasTrailer: false,
  ...extra,
});
const movies = [movie(1, { hasTrailer: true }), movie(2), movie(3)];

/** The slide that is showing: the only one that isn't inert (jsdom doesn't hide inert content). */
const shownSlide = () =>
  screen.getAllByRole("group", { hidden: true }).find((slide) => !slide.hasAttribute("inert"))!;
const shownTitle = () => shownSlide().querySelector("h3")?.textContent;

describe("HomeHero (SPEC-web-home.md → Hero)", () => {
  it("is named by its heading and shows the first Movie, with a link to its page", () => {
    render(<HomeHero heading="From your Watchlist" movies={movies} />);
    expect(screen.getByRole("region", { name: "From your Watchlist" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Featured Movies" })).toHaveAttribute(
      "aria-roledescription",
      "carousel",
    );
    expect(shownTitle()).toBe("Movie 1");
    expect(screen.getByRole("link", { name: "Movie 1" })).toHaveAttribute("href", "/movies/1");
    expect(screen.getByRole("group", { name: "1 of 3" })).not.toHaveAttribute("inert");
  });

  it("[criterion 7] changes slide by dot, by previous/next and by the arrow keys", async () => {
    const user = userEvent.setup();
    render(<HomeHero heading="Highest rated" movies={movies} />);

    await user.click(screen.getByRole("button", { name: "Show Movie 3" }));
    expect(shownTitle()).toBe("Movie 3");
    expect(screen.getByRole("button", { name: "Show Movie 3" })).toHaveAttribute("aria-current", "true");

    await user.click(screen.getByRole("button", { name: "Next Movie" }));
    expect(shownTitle()).toBe("Movie 1");

    await user.keyboard("{ArrowLeft}");
    expect(shownTitle()).toBe("Movie 3");
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(shownTitle()).toBe("Movie 2");
  });

  it("a card in the list shows its Movie in the hero instead of navigating", async () => {
    const user = userEvent.setup();
    render(<HomeHero heading="Highest rated" movies={movies} />);
    const list = screen.getByRole("list");

    await user.click(within(list).getByRole("button", { name: /Movie 2/ }));

    expect(shownTitle()).toBe("Movie 2");
    expect(within(list).getByRole("button", { name: /Movie 2/ })).toHaveAttribute("aria-current", "true");
  });

  it("links the play button to the Movie's Trailer only when it has one", async () => {
    const user = userEvent.setup();
    render(<HomeHero heading="Highest rated" movies={movies} />);
    expect(within(shownSlide()).getByRole("link", { name: "Play the trailer: Movie 1" })).toHaveAttribute(
      "href",
      "/movies/1#trailer",
    );

    await user.click(screen.getByRole("button", { name: "Next Movie" }));
    expect(within(shownSlide()).queryByRole("link", { name: /Play the trailer/ })).not.toBeInTheDocument();
  });

  it("has no carousel controls for a single Movie", () => {
    render(<HomeHero heading="From your Watchlist" movies={[movie(1)]} />);
    expect(screen.queryByRole("button", { name: "Next Movie" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Show / })).not.toBeInTheDocument();
  });
});
