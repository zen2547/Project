import { certificationLabel, formatDate, formatLongDate, formatRuntime, youtubeId } from "./format";

describe("formatRuntime", () => {
  it.each([
    [148, "2h 28m"],
    [120, "2h 00m"],
    [45, "45m"],
    [null, ""],
    [0, ""],
  ])("%s → %s", (input, expected) => expect(formatRuntime(input)).toBe(expected));
});

describe("certificationLabel", () => {
  it("shows the audience form and hides NOT_RATED", () => {
    expect(certificationLabel("PG_13")).toBe("PG-13");
    expect(certificationLabel("NC_17")).toBe("NC-17");
    expect(certificationLabel("R")).toBe("R");
    expect(certificationLabel("NOT_RATED")).toBe("");
  });
});

describe("dates", () => {
  it("formats Review dates and birth dates in English", () => {
    expect(formatDate("2026-11-12T23:30:00.000Z")).toBe("12 Nov 2026");
    expect(formatLongDate("1970-07-30")).toBe("30 July 1970");
  });
});

describe("youtubeId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=YoHD9XEInc0", "YoHD9XEInc0"],
    ["https://youtu.be/YoHD9XEInc0", "YoHD9XEInc0"],
    ["https://www.youtube-nocookie.com/embed/YoHD9XEInc0", "YoHD9XEInc0"],
  ])("reads %s", (url, id) => expect(youtubeId(url)).toBe(id));

  it("returns null for search links and other sites", () => {
    expect(youtubeId("https://www.youtube.com/results?search_query=inception+trailer")).toBeNull();
    expect(youtubeId("https://vimeo.com/123")).toBeNull();
    expect(youtubeId("not a url")).toBeNull();
  });
});
