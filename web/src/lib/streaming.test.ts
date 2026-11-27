import type { StreamingLink } from "@/lib/api/types";
import { groupStreamingLinks } from "./streaming";

const link = (id: number, name: string, access: StreamingLink["access"]): StreamingLink => ({
  service: { id, name, logoUrl: null },
  access,
  url: `https://example.com/${id}?q=${access}`,
});

describe("groupStreamingLinks", () => {
  it("groups Included, Free, then Rent or buy, and leaves empty groups out", () => {
    const groups = groupStreamingLinks([
      link(1, "Netflix", "INCLUDED"),
      link(2, "Tubi", "FREE"),
      link(3, "Apple TV", "BUY"),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["included", "free", "rentBuy"]);
    expect(groupStreamingLinks([link(3, "Apple TV", "RENT")]).map((g) => g.key)).toEqual(["rentBuy"]);
    expect(groupStreamingLinks([])).toEqual([]);
  });

  it("shows a service that both rents and sells once, as Rent · Buy", () => {
    const [group] = groupStreamingLinks([link(3, "Apple TV", "RENT"), link(3, "Apple TV", "BUY"), link(4, "Google Play", "BUY")]);
    expect(group.items.map((i) => [i.service.name, i.offer])).toEqual([
      ["Apple TV", "rentBuy"],
      ["Google Play", "buy"],
    ]);
  });

  it("puts the Member's services first in their row, keeping the rest in order", () => {
    const [group] = groupStreamingLinks(
      [link(1, "Apple TV+", "INCLUDED"), link(2, "Disney+", "INCLUDED"), link(3, "Netflix", "INCLUDED")],
      [3],
    );
    expect(group.items.map((i) => [i.service.name, i.mine])).toEqual([
      ["Netflix", true],
      ["Apple TV+", false],
      ["Disney+", false],
    ]);
  });

  it("keeps a service that is Included and also for Rent in both groups", () => {
    const groups = groupStreamingLinks([link(1, "Prime Video", "INCLUDED"), link(1, "Prime Video", "RENT")]);
    expect(groups.map((g) => g.key)).toEqual(["included", "rentBuy"]);
  });
});
