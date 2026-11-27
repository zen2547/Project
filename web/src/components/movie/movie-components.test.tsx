import { render, screen } from "@testing-library/react";
import { MovieCard } from "./movie-card";
import { Poster, posterColor } from "./poster";
import { RatingBadge } from "./rating-badge";

describe("posterColor", () => {
  it("gives the same key the same colour, whatever the case", () => {
    expect(posterColor("Sci-Fi")).toBe(posterColor("sci-fi"));
    expect(["violet", "teal", "wine", "moss", "bronze", "navy"]).toContain(posterColor("Drama"));
  });
});

describe("Poster", () => {
  it("shows the placeholder with the title and Genre when there is no poster", () => {
    render(<Poster title="Inception" genre="Sci-Fi" />);
    expect(screen.getByText("Inception")).toBeInTheDocument();
    expect(screen.getByText("Sci-Fi")).toBeInTheDocument();
  });

  it("uses the real poster image (decorative) when there is one", () => {
    const { container } = render(
      <Poster title="Inception" posterUrl="https://image.tmdb.org/t/p/w500/x.jpg" />,
    );
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("alt", "");
    expect(screen.queryByText("Inception")).not.toBeInTheDocument();
  });
});

describe("RatingBadge", () => {
  it('says "No ratings yet" instead of 0', () => {
    render(<RatingBadge rating={null} />);
    expect(screen.getByText("No ratings yet")).toBeInTheDocument();
  });

  it("reads the large badge for screen readers", () => {
    render(<RatingBadge rating={{ average: 8.7, count: 5 }} size="lg" />);
    expect(screen.getByText("Community Rating 8.7 out of 10 from 5 Reviews")).toBeInTheDocument();
  });

  it("uses the singular for one Review", () => {
    render(<RatingBadge rating={{ average: 9, count: 1 }} size="lg" />);
    expect(screen.getByText("Community Rating 9.0 out of 10 from 1 Review")).toBeInTheDocument();
  });
});

describe("MovieCard", () => {
  it("is one link to the Movie page with title, year and rating", () => {
    render(
      <MovieCard
        movie={{ id: 4, title: "Inception", releaseYear: 2010, communityRating: { average: 8.7, count: 5 } }}
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/movies/4");
    expect(link).toHaveTextContent("Inception");
    expect(link).toHaveTextContent("2010");
  });
});
