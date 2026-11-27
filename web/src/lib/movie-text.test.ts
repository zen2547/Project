import { genreName, movieSynopsis, movieTitle } from "./movie-text";

describe("movieTitle", () => {
  it("uses the Thai title on a Thai page", () => {
    expect(movieTitle({ title: "Inception", titleTh: "อินเซ็ปชั่น" }, "th")).toBe("อินเซ็ปชั่น");
  });
  it("keeps English on an English page", () => {
    expect(movieTitle({ title: "Inception", titleTh: "อินเซ็ปชั่น" }, "en")).toBe("Inception");
  });
  it("falls back to English when the Thai title is missing or blank", () => {
    expect(movieTitle({ title: "Inception", titleTh: null }, "th")).toBe("Inception");
    expect(movieTitle({ title: "Inception", titleTh: "  " }, "th")).toBe("Inception");
    expect(movieTitle({ title: "Inception" }, "th")).toBe("Inception");
  });
});

describe("movieSynopsis", () => {
  it("prefers Thai on a Thai page, falls back to English, and keeps null", () => {
    expect(movieSynopsis({ synopsis: "A thief.", synopsisTh: "โจร" }, "th")).toBe("โจร");
    expect(movieSynopsis({ synopsis: "A thief.", synopsisTh: "" }, "th")).toBe("A thief.");
    expect(movieSynopsis({ synopsis: "A thief.", synopsisTh: "โจร" }, "en")).toBe("A thief.");
    expect(movieSynopsis({ synopsis: null, synopsisTh: null }, "th")).toBeNull();
  });
});

describe("genreName", () => {
  it("uses nameTh in Thai when present", () => {
    expect(genreName({ name: "Drama", nameTh: "ดราม่า" }, "th")).toBe("ดราม่า");
    expect(genreName({ name: "Drama", nameTh: null }, "th")).toBe("Drama");
    expect(genreName({ name: "Drama", nameTh: "ดราม่า" }, "en")).toBe("Drama");
  });
});
