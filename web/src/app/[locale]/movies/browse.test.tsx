import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Pagination, pageWindow } from "@/components/pagination";
import { parseMovieQuery } from "@/lib/movie-query";
import { intlWrapper } from "@/test/intl";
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

describe("BrowseFilters: Ready to watch on my apps", () => {
  const switches = () => screen.queryAllByRole("switch", { name: "Ready to watch on my apps" });

  it("is not shown to a Guest or a Member without My Services", () => {
    render(<BrowseFilters query={parseMovieQuery({}, 2026)} genres={genres} />);
    expect(switches()).toHaveLength(0);
  });

  it("turns on as ?ready=1, keeps the other filters and resets the page", async () => {
    render(<BrowseFilters query={parseMovieQuery({ genreId: "3", page: "4" }, 2026)} genres={genres} canBeReady />);
    expect(switches()[0]).toHaveAttribute("aria-checked", "false");
    await userEvent.click(switches()[0]);
    expect(push).toHaveBeenCalledWith("/movies?genreId=3&ready=1", { scroll: false });
  });

  it("turns off by dropping ready from the URL", async () => {
    render(<BrowseFilters query={parseMovieQuery({ ready: "1" }, 2026)} genres={genres} canBeReady />);
    expect(switches()[0]).toHaveAttribute("aria-checked", "true");
    await userEvent.click(switches()[0]);
    expect(push).toHaveBeenCalledWith("/movies", { scroll: false });
  });

  it("shows Genre options in Thai on a Thai page", () => {
    render(<BrowseFilters query={parseMovieQuery({}, 2026)} genres={[{ id: 3, name: "Sci-Fi", nameTh: "ไซไฟ" }]} />, {
      wrapper: intlWrapper("th"),
    });
    expect(screen.getAllByRole("option", { name: "ไซไฟ" }).length).toBeGreaterThan(0);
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
