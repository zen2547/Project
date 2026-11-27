import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PersonPage } from "@/lib/api/types";
import { getPerson } from "@/lib/data/people";
import { PersonBio } from "./person-bio";
import { PersonContent } from "./person-content";
import { PersonView } from "./person-view";

vi.mock("next/cache", () => ({ cacheLife: vi.fn<() => void>(), cacheTag: vi.fn<() => void>() }));
vi.mock("@/lib/data/people", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/people")>()),
  getPerson: vi.fn<typeof import("@/lib/data/people").getPerson>(),
}));

const nolan: PersonPage = {
  id: 4,
  name: "Christopher Nolan",
  photoUrl: null,
  bio: "British-American filmmaker.",
  birthDate: "1970-07-30",
  filmography: [
    {
      creditId: 1,
      role: "DIRECTOR",
      character: null,
      movie: { id: 10, title: "Inception", titleTh: null, releaseYear: 2010, posterUrl: null },
    },
    {
      creditId: 2,
      role: "WRITER",
      character: null,
      movie: { id: 10, title: "Inception", titleTh: null, releaseYear: 2010, posterUrl: null },
    },
    {
      creditId: 3,
      role: "CAST",
      character: "Cobb",
      movie: { id: 11, title: "Following", titleTh: null, releaseYear: 1998, posterUrl: null },
    },
  ],
};

const section = (name: string) => screen.getByRole("region", { name });

describe("PersonView (SPEC-web-people.md)", () => {
  it("[criterion 1] shows a Movie they directed and wrote under both Director and Writer", () => {
    render(<PersonView person={nolan} />);
    expect(within(section("Director")).getByRole("link", { name: /Inception/ })).toHaveAttribute(
      "href",
      "/movies/10",
    );
    expect(within(section("Writer")).getByRole("link", { name: /Inception/ })).toHaveAttribute(
      "href",
      "/movies/10",
    );
  });

  it("[criterion 2] Cast entries show the character", () => {
    render(<PersonView person={nolan} />);
    expect(within(section("Cast")).getByText(/as Cobb/)).toBeInTheDocument();
    expect(within(section("Director")).queryByText(/as /)).not.toBeInTheDocument();
  });

  it("[criterion 3] entries are newest first inside a section", () => {
    render(
      <PersonView
        person={{
          ...nolan,
          filmography: [1998, 2020, 2010].map((year, i) => ({
            creditId: i,
            role: "DIRECTOR" as const,
            character: null,
            movie: { id: i, title: `Film ${year}`, titleTh: null, releaseYear: year, posterUrl: null },
          })),
        }}
      />,
    );
    const titles = within(section("Director"))
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(titles).toEqual([
      expect.stringContaining("Film 2020"),
      expect.stringContaining("Film 2010"),
      expect.stringContaining("Film 1998"),
    ]);
  });

  it("[criterion 5] without a photo: an initials placeholder hidden from screen readers, and the name as text", () => {
    render(<PersonView person={nolan} />);
    const placeholder = screen.getByTestId("person-initials");
    expect(placeholder).toHaveTextContent("CN");
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("heading", { level: 1, name: "Christopher Nolan" })).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it('with a photo: a decorative image (alt="")', () => {
    const { container } = render(
      <PersonView person={{ ...nolan, photoUrl: "https://image.tmdb.org/t/p/w185/nolan.jpg" }} />,
    );
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.queryByTestId("person-initials")).not.toBeInTheDocument();
  });

  it('shows "Born 30 July 1970" and the bio', () => {
    render(<PersonView person={nolan} />);
    expect(screen.getByText("Born 30 July 1970")).toBeInTheDocument();
    expect(screen.getByText("British-American filmmaker.")).toBeInTheDocument();
  });

  it("hides the birth line and the bio when they are missing", () => {
    render(<PersonView person={{ ...nolan, birthDate: null, bio: null }} />);
    expect(screen.queryByText(/^Born/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Biography" })).not.toBeInTheDocument();
  });

  it('No Credits → "No Movies in the catalogue yet"', () => {
    render(<PersonView person={{ ...nolan, filmography: [] }} />);
    expect(screen.getByRole("status")).toHaveTextContent("No Movies in the catalogue yet");
    expect(screen.queryByRole("heading", { level: 2, name: "Cast" })).not.toBeInTheDocument();
  });
});

describe("PersonBio", () => {
  it('"Read more" expands the clamped text and "Show less" clamps it again', async () => {
    // jsdom has no layout: pretend the text is taller than its 5-line box.
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120);
    render(<PersonBio text="A long biography." />);

    const button = screen.getByRole("button", { name: "Read more" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("A long biography.")).toHaveClass("line-clamp-5");

    await userEvent.click(button);
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("A long biography.")).not.toHaveClass("line-clamp-5");
    vi.restoreAllMocks();
  });

  it("shows no button when the bio fits", () => {
    render(<PersonBio text="Short." />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("PersonContent → 404 (criterion 4)", () => {
  const isNotFound = (error: unknown) =>
    typeof error === "object" &&
    error !== null &&
    String((error as { digest?: string }).digest).includes("404");

  it("/people/abc is the 404 page without calling the API", async () => {
    const error = await PersonContent({ params: Promise.resolve({ id: "abc" }) }).catch((e: unknown) => e);
    expect(isNotFound(error)).toBe(true);
    expect(getPerson).not.toHaveBeenCalled();
  });

  it("an unknown id (API 404 → null) is the 404 page", async () => {
    vi.mocked(getPerson).mockResolvedValueOnce(null);
    const error = await PersonContent({ params: Promise.resolve({ id: "999" }) }).catch((e: unknown) => e);
    expect(isNotFound(error)).toBe(true);
  });

  it("a known id renders the Person", async () => {
    vi.mocked(getPerson).mockResolvedValueOnce(nolan);
    render(await PersonContent({ params: Promise.resolve({ id: "4" }) }));
    expect(screen.getByRole("heading", { level: 1, name: "Christopher Nolan" })).toBeInTheDocument();
  });
});
