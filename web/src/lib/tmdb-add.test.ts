import { ApiError } from "@/lib/api/errors";
import { addErrorFor } from "./tmdb-add";

describe("addErrorFor (SPEC-add-from-tmdb: what each failure tells the Member)", () => {
  it.each([
    [401, "signed-out"],
    [404, "tmdbNotFound"],
    [422, "tmdbNoReleaseDate"],
    [429, "tmdbRateLimited"],
    [503, "tmdbNotSetUp"],
    [502, "tmdbUnreachable"],
    [500, "generic"],
    [400, "generic"],
  ])("API %i → %s", (status, code) => {
    expect(addErrorFor(new ApiError(status, ["whatever the API said"]))).toBe(code);
  });

  it("a call that never reached the API → unreachable", () => {
    expect(addErrorFor(new ApiError(0, ["Can't reach the Lumen API. Is it running?"], "network"))).toBe(
      "tmdbUnreachable",
    );
  });

  it("anything else → generic, never English text", () => {
    expect(addErrorFor(new Error("boom"))).toBe("generic");
  });
});
