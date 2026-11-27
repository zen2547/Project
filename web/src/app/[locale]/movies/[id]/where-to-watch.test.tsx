import { render, screen, within } from "@testing-library/react";
import type { StreamingLink } from "@/lib/api/types";
import { intlWrapper } from "@/test/intl";
import { MovieHeading } from "./movie-heading";
import { WhereToWatch } from "./where-to-watch";

const link = (
  id: number,
  name: string,
  access: StreamingLink["access"],
  logoUrl: string | null = null,
): StreamingLink => ({
  service: { id, name, logoUrl },
  access,
  url: `https://www.${name.toLowerCase().replace(/\W/g, "")}.com/search?q=Inception`,
});

const links = [
  link(1, "Disney+", "INCLUDED", "https://image.tmdb.org/t/p/original/disney.jpg"),
  link(2, "Netflix", "INCLUDED"),
  link(3, "Viu", "FREE"),
  link(4, "Apple TV", "RENT"),
  link(4, "Apple TV", "BUY"),
  link(5, "YouTube", "RENT"),
];
const props = { title: "Inception", links, checkedAt: "2026-11-12T08:00:00Z" };

describe("WhereToWatch (SPEC-where-to-watch → Web)", () => {
  it("groups by Access, each group a list of services", () => {
    render(<WhereToWatch {...props} />);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Included", "Free", "Rent or buy"]);
    const lists = screen.getAllByRole("list");
    expect(within(lists[0]).getAllByRole("link")).toHaveLength(2);
    expect(within(lists[1]).getAllByRole("link")).toHaveLength(1);
    expect(within(lists[2]).getAllByRole("link")).toHaveLength(2);
  });

  it("labels a service that both rents and sells once, 'Rent · Buy', and a rent-only one 'Rent'", () => {
    render(<WhereToWatch {...props} />);
    const apple = screen.getByRole("link", { name: "Search for Inception on Apple TV" });
    expect(apple).toHaveTextContent("Rent · Buy");
    expect(screen.getAllByRole("link", { name: /Apple TV/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Search for Inception on YouTube" })).toHaveTextContent("Rent");
    expect(screen.getByRole("link", { name: "Search for Inception on YouTube" })).not.toHaveTextContent("Buy");
  });

  it("every logo is a link named 'Search for <title> on <service>' that opens a new tab safely", () => {
    render(<WhereToWatch {...props} />);
    const netflix = screen.getByRole("link", { name: "Search for Inception on Netflix" });
    expect(netflix).toHaveAttribute("href", "https://www.netflix.com/search?q=Inception");
    for (const a of screen.getAllByRole("link")) {
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("shows the logo, or a placeholder tile with the initial when there is none", () => {
    const { container } = render(<WhereToWatch {...props} />);
    const disney = screen.getByRole("link", { name: "Search for Inception on Disney+" });
    expect(disney.querySelector("img")?.getAttribute("src")).toContain("image.tmdb.org");
    const netflix = screen.getByRole("link", { name: "Search for Inception on Netflix" });
    expect(netflix.querySelector("img")).toBeNull();
    expect(netflix).toHaveTextContent("N");
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(within(netflix).getByText("Netflix")).toBeInTheDocument();
  });

  it("rings the Member's services in gold and lists them first in their row", () => {
    render(<WhereToWatch {...props} mineIds={[2]} />);
    const included = within(screen.getAllByRole("list")[0]).getAllByRole("link");
    expect(included.map((a) => a.getAttribute("aria-label"))).toEqual([
      "Search for Inception on Netflix",
      "Search for Inception on Disney+",
    ]);
    const ring = (a: HTMLElement) => a.querySelector("[data-mine]");
    expect(ring(included[0])).not.toBeNull();
    expect(ring(included[0])!.className).toContain("ring-gold");
    expect(ring(included[1])).toBeNull();
    // The ring is also said in words.
    expect(included[0]).toHaveAccessibleDescription("On your apps");
  });

  it("shows 'Updated <date> · Data from JustWatch', and no line without streamingCheckedAt", () => {
    const { rerender } = render(<WhereToWatch {...props} />);
    expect(screen.getByText("Updated 12 Nov 2026 · Data from JustWatch")).toBeInTheDocument();
    rerender(<WhereToWatch {...props} checkedAt={null} />);
    expect(screen.queryByText(/JustWatch/)).not.toBeInTheDocument();
  });

  it("renders nothing without links", () => {
    const { container } = render(<WhereToWatch {...props} links={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("speaks Thai on a Thai page (GLOSSARY words, Thai date)", () => {
    render(<WhereToWatch {...props} title="อินเซ็ปชั่น" />, { wrapper: intlWrapper("th") });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "รวมในแพ็กเกจ",
      "ดูฟรี",
      "เช่าหรือซื้อ",
    ]);
    expect(screen.getByRole("link", { name: "ค้นหา อินเซ็ปชั่น บน Apple TV" })).toHaveTextContent("เช่า · ซื้อ");
    expect(screen.getByText("อัปเดตเมื่อ 12 พ.ย. 2026 · ข้อมูลจาก JustWatch")).toBeInTheDocument();
  });
});

describe("MovieHeading (SPEC-web-i18n → Movie page in Thai)", () => {
  const inception = { title: "Inception", titleTh: "อินเซ็ปชั่น" };

  it("in Thai the Thai title is the h1 and the English title sits under it with lang=en", () => {
    render(<MovieHeading movie={inception} />, { wrapper: intlWrapper("th") });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("อินเซ็ปชั่น");
    const english = screen.getByText("Inception");
    expect(english).toHaveAttribute("lang", "en");
    expect(english.tagName).toBe("P");
    expect(english.className).toContain("text-muted-foreground");
  });

  it("in Thai without a Thai title there is only the English h1, no repeat", () => {
    render(<MovieHeading movie={{ title: "Inception", titleTh: null }} />, { wrapper: intlWrapper("th") });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Inception");
    expect(screen.getAllByText("Inception")).toHaveLength(1);
  });

  it("in English the h1 is the English title even when a Thai one exists", () => {
    render(<MovieHeading movie={inception} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Inception");
    expect(screen.queryByText("อินเซ็ปชั่น")).not.toBeInTheDocument();
  });
});
