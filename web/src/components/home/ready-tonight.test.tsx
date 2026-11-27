import { render, screen, within } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import type { MovieCardData } from "@/lib/api/types";
import { getReadyTonight } from "@/lib/data/ready-tonight";
import { intlWrapper } from "@/test/intl";
import { ReadyTonightRow } from "./home-rows";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn<() => void>() }),
}));
vi.mock("next/server", () => ({ connection: vi.fn<() => Promise<void>>(async () => {}) }));
vi.mock("@/lib/data/ready-tonight", () => ({
  getReadyTonight: vi.fn<typeof import("@/lib/data/ready-tonight").getReadyTonight>(),
}));

const card = (id: number, titleTh: string | null = null): MovieCardData => ({
  id,
  title: `Movie ${id}`,
  titleTh,
  releaseYear: 2000 + id,
  posterUrl: null,
  communityRating: null,
});

describe("ReadyTonightRow (SPEC-where-to-watch → Home)", () => {
  it("is a row of the Member's ready Movies that links to the Watchlist", async () => {
    vi.mocked(getReadyTonight).mockResolvedValue([card(1), card(2)]);
    render(<>{await ReadyTonightRow()}</>);
    const row = screen.getByRole("region", { name: "Ready to watch tonight" });
    expect(within(row).getAllByRole("listitem")).toHaveLength(2);
    expect(within(row).getByRole("link", { name: /^See all/ })).toHaveAttribute("href", "/me/watchlist");
  });

  it("is hidden when nothing is ready (Guest, no My Services, empty intersection)", async () => {
    vi.mocked(getReadyTonight).mockResolvedValue([]);
    expect(await ReadyTonightRow()).toBeNull();
  });

  it("shows its own error with Retry when the call fails", async () => {
    vi.mocked(getReadyTonight).mockRejectedValue(new ApiError(0, ["Can't reach the Lumen API. Is it running?"], "network"));
    render(<>{await ReadyTonightRow()}</>);
    const row = screen.getByRole("region", { name: "Ready to watch tonight" });
    expect(within(row).getByRole("alert")).toHaveTextContent("Couldn't load this row");
  });

  it("speaks Thai, with Thai Movie titles on the cards", async () => {
    globalThis.__testLocale = "th";
    try {
      vi.mocked(getReadyTonight).mockResolvedValue([card(1, "อินเซ็ปชั่น")]);
      const node = await ReadyTonightRow();
      render(<>{node}</>, { wrapper: intlWrapper("th") });
      const row = screen.getByRole("region", { name: "พร้อมดูคืนนี้" });
      expect(within(row).getByText("อินเซ็ปชั่น")).toBeInTheDocument();
      expect(within(row).queryByText("Movie 1")).not.toBeInTheDocument();
    } finally {
      globalThis.__testLocale = undefined;
    }
  });
});

declare global {
  // eslint-disable-next-line no-var
  var __testLocale: "en" | "th" | undefined;
}
