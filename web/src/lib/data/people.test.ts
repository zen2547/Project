import { publicApi } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import type { FilmographyEntry } from "@/lib/api/types";
import { getPerson, groupFilmography, initialsOf, parsePersonId } from "./people";

vi.mock("next/cache", () => ({ cacheLife: vi.fn<() => void>(), cacheTag: vi.fn<() => void>() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  publicApi: { GET: vi.fn<typeof import("@/lib/api/client").publicApi.GET>() },
}));

const GET = vi.mocked(publicApi.GET);
const respond = (status: number, body: unknown) =>
  Promise.resolve(
    status < 400
      ? { data: body, response: new Response(null, { status }) }
      : { error: body, response: new Response(null, { status }) },
  ) as unknown as ReturnType<typeof publicApi.GET>;

const entry = (
  creditId: number,
  role: FilmographyEntry["role"],
  title: string,
  releaseYear: number,
  character: string | null = null,
): FilmographyEntry => ({
  creditId,
  role,
  character,
  movie: { id: creditId * 10, title, titleTh: null, releaseYear, posterUrl: null },
});

describe("parsePersonId (rule 1)", () => {
  it.each(["1", "42", "9007199254740991"])("accepts %s", (raw) => {
    expect(parsePersonId(raw)).toBe(Number(raw));
  });

  it.each(["abc", "0", "-2", "1.5", "01", "", " 3", "9007199254740993"])("rejects %j", (raw) => {
    expect(parsePersonId(raw)).toBeNull();
  });
});

describe("getPerson", () => {
  it("returns the Person from GET /people/{id}", async () => {
    GET.mockReturnValueOnce(respond(200, { id: 4, name: "Christopher Nolan" }));
    await expect(getPerson(4)).resolves.toMatchObject({ name: "Christopher Nolan" });
    expect(GET).toHaveBeenCalledWith("/people/{id}", { params: { path: { id: 4 } } });
  });

  it("turns an API 404 into null (the page then shows the 404 page)", async () => {
    GET.mockReturnValueOnce(respond(404, { message: "Person not found" }));
    await expect(getPerson(999)).resolves.toBeNull();
  });

  it("lets other errors through to error.tsx", async () => {
    GET.mockReturnValueOnce(respond(500, { message: "boom" }));
    const error = await getPerson(4).catch((e: unknown) => e);
    expect(isApiError(error, "server")).toBe(true);
  });
});

describe("groupFilmography", () => {
  it("[criterion 1] a Movie they directed and wrote appears under both Director and Writer", () => {
    const sections = groupFilmography([
      entry(1, "DIRECTOR", "Inception", 2010),
      entry(2, "WRITER", "Inception", 2010),
    ]);
    expect(sections.map((s) => [s.role, s.entries.map((e) => e.movie.title)])).toEqual([
      ["DIRECTOR", ["Inception"]],
      ["WRITER", ["Inception"]],
    ]);
  });

  it("orders sections Director → Writer → Cast and skips empty ones", () => {
    const sections = groupFilmography([entry(1, "CAST", "A", 2000, "Cobb"), entry(2, "DIRECTOR", "B", 2001)]);
    expect(sections.map((s) => s.role)).toEqual(["DIRECTOR", "CAST"]);
  });

  it("[criterion 3] newest year first inside each section, then title A–Z", () => {
    const sections = groupFilmography([
      entry(1, "CAST", "Memento", 2000),
      entry(2, "CAST", "Tenet", 2020),
      entry(3, "CAST", "Interstellar", 2014),
      entry(4, "CAST", "Dunkirk", 2017),
      entry(5, "CAST", "Alpha", 2017),
    ]);
    expect(sections[0]?.entries.map((e) => e.movie.title)).toEqual([
      "Tenet",
      "Alpha",
      "Dunkirk",
      "Interstellar",
      "Memento",
    ]);
  });
});

describe("initialsOf", () => {
  it.each([
    ["Christopher Nolan", "CN"],
    ["Hayao Miyazaki", "HM"],
    ["Joseph Gordon-Levitt", "JG"],
    ["Zendaya", "Z"],
    ["  bong  joon  ho ", "BH"],
  ])("%s → %s", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });
});
