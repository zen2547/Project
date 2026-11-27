// A tiny stand-in for TMDB's v3 API, for the Playwright run only (SPEC-add-from-tmdb.md).
// start-api.mjs starts it and points the API at it with TMDB_BASE_URL, so the API runs its normal
// code and the real TMDB is never called. It serves the few endpoints "add from TMDB" uses.
import { createServer } from "node:http";

export const FAKE_TMDB_TOKEN = "e2e-fake-token";

/**
 * Films Lumen's seed doesn't have: a search finds them only on TMDB. The Playwright run uses one
 * per project (desktop, mobile), because the first add makes that film part of the shared database.
 */
export const FAKE_FILMS = {
  desktop: { id: 990100, title: "Moonlit Harbor", year: 2019, titleTh: "ท่าเรือใต้แสงจันทร์" },
  mobile: { id: 990101, title: "Starlit Pier", year: 2021, titleTh: "ท่าเทียบเรือใต้แสงดาว" },
};

const PEOPLE = {
  990201: { id: 990201, name: "Mira Calder", biography: "Directs quiet harbour dramas.", birthday: "1978-03-02" },
  990202: { id: 990202, name: "Jon Vale", biography: "Plays the harbour master.", birthday: "1985-11-20" },
  990203: { id: 990203, name: "Tess Arden", biography: "Plays the lighthouse keeper.", birthday: "1990-06-14" },
};

const film = ({ id, title, year, titleTh }) => ({
  id,
  title,
  release_date: `${year}-09-12`,
  runtime: 104,
  overview: "A harbour town waits for a ship that left thirty years ago.",
  poster_path: null,
  genres: [{ id: 18, name: "Drama" }],
  credits: {
    cast: [
      { id: 990202, name: "Jon Vale", character: "Harbour Master", order: 0 },
      { id: 990203, name: "Tess Arden", character: "Lighthouse Keeper", order: 1 },
    ],
    crew: [{ id: 990201, name: "Mira Calder", job: "Director", department: "Directing" }],
  },
  keywords: { keywords: [{ id: 7001, name: "harbour" }] },
  // No Trailers or Photos: their covers would make the web server fetch YouTube and TMDB images.
  videos: { results: [] },
  images: { backdrops: [] },
  release_dates: { results: [{ iso_3166_1: "US", release_dates: [{ certification: "PG" }] }] },
  translations: {
    translations: [{ iso_639_1: "th", data: { title: titleTh, overview: "เมืองท่ารอเรือที่ออกไปเมื่อสามสิบปีก่อน" } }],
  },
  "watch/providers": {
    results: {
      TH: {
        link: `https://www.themoviedb.org/movie/${id}/watch?locale=TH`,
        flatrate: [{ provider_id: 8, provider_name: "Netflix", logo_path: "/netflix.jpg" }],
      },
    },
  },
});

const MOVIES = Object.fromEntries(Object.values(FAKE_FILMS).map((f) => [f.id, film(f)]));

const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

/** Starts the fake on 127.0.0.1:`port`; resolves to the server (call `.close()` to stop it). */
export function startFakeTmdb(port) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.headers.authorization !== `Bearer ${FAKE_TMDB_TOKEN}`) return json(res, 401, { status_message: "Invalid token" });

    const path = url.pathname.replace(/^\/3/, "");
    if (path === "/search/movie") {
      const wanted = (url.searchParams.get("query") ?? "").trim().toLowerCase();
      const hits = Object.values(MOVIES).filter((m) => m.title.toLowerCase().includes(wanted));
      return json(res, 200, {
        page: 1,
        total_pages: 1,
        results: hits.map((m) => ({ id: m.id, title: m.title, release_date: m.release_date, poster_path: m.poster_path })),
      });
    }
    if (path === "/genre/movie/list") return json(res, 200, { genres: [{ id: 18, name: "ดราม่า" }] });

    const movie = /^\/movie\/(\d+)$/.exec(path);
    if (movie) return MOVIES[movie[1]] ? json(res, 200, MOVIES[movie[1]]) : json(res, 404, { status_message: "Not found" });
    const person = /^\/person\/(\d+)$/.exec(path);
    if (person) return PEOPLE[person[1]] ? json(res, 200, PEOPLE[person[1]]) : json(res, 404, { status_message: "Not found" });
    return json(res, 404, { status_message: "Not found" });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
