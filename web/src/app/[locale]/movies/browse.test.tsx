import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Pagination, pageWindow } from "@/components/pagination";
import { parseMovieQuery } from "@/lib/movie-query";
import { BrowseFilters } from "./browse-filters";

const push = vi.fn<(href: string, opts?: unknown) => void>();
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  useRouter: () => ({ push }),
}));

const genres = [
  { id: 1, name: "Action" },
  { id: 3, name: "Sci-Fi" },
];

beforeEach(() => push.mockClear());

describe("BrowseFilters", () => {
  it("writes the Genre into the URL and resets the page to 1", async () => {
    render(<BrowseFilters query={parseMovieQuery({ q: "dark", page: "3" }, 2026)} genres={genres} />);
    await userEvent.selectOptions(screen.getAllByLabelText("Genre")[0], "3");
    expect(push).toHaveBeenCalledWith("/movies?q=dark&genreId=3", { scroll: false });
  });

  it("changes the sort (and order) from the select", async () => {
    render(<BrowseFilters query={parseMovieQuery({}, 2026)} genres={genres} />);
    await userEvent.selectOptions(screen.getAllByLabelText("Sort")[0], "year:asc");
    expect(push).toHaveBeenCalledWith("/movies?sort=year&order=asc", { scroll: false });
  });

  it("submits the title search with Enter", async () => {
    render(<BrowseFilters query={parseMovieQuery({}, 2026)} genres={genres} />);
    await userEvent.type(screen.getByLabelText("Title"), "matrix{Enter}");
    expect(push).toHaveBeenCalledWith("/movies?q=matrix", { scroll: false });
  });
});

describe("Pagination", () => {
  const hrefFor = (p: number) => `/movies?page=${p}`;

  it("marks the current page and links the neighbours", () => {
    render(<Pagination page={2} limit={24} total={128} hrefFor={hrefFor} />);
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Previous page" })).toHaveAttribute("href", "/movies?page=1");
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute("href", "/movies?page=3");
    expect(screen.getByText("Page 2 of 6")).toBeInTheDocument();
  });

  it("disables Previous on page 1 and hides itself for a single page", () => {
    const { rerender } = render(<Pagination page={1} limit={24} total={30} hrefFor={hrefFor} />);
    expect(screen.getByLabelText("Previous page")).toHaveAttribute("aria-disabled", "true");
    rerender(<Pagination page={1} limit={24} total={10} hrefFor={hrefFor} />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("collapses long ranges with gaps", () => {
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });
});
