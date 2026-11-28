import imageLoader, { tmdbSized } from "./image-loader";

describe("image loader (docs/DEPLOY.md → Images)", () => {
  it("asks TMDB for the smallest poster width that covers the request", () => {
    const poster = "https://image.tmdb.org/t/p/w500/abc.jpg";
    expect(tmdbSized(poster, 64)).toBe("https://image.tmdb.org/t/p/w92/abc.jpg");
    expect(tmdbSized(poster, 300)).toBe("https://image.tmdb.org/t/p/w342/abc.jpg");
    expect(tmdbSized(poster, 3840)).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
  });

  it("uses the backdrop and People sizes for those families", () => {
    expect(tmdbSized("https://image.tmdb.org/t/p/w1280/b.jpg", 640)).toBe("https://image.tmdb.org/t/p/w780/b.jpg");
    expect(tmdbSized("https://image.tmdb.org/t/p/w185/p.jpg", 32)).toBe("https://image.tmdb.org/t/p/w45/p.jpg");
  });

  it("keeps an unknown TMDB size as it is", () => {
    expect(tmdbSized("https://image.tmdb.org/t/p/original/x.png", 100)).toBe("https://image.tmdb.org/t/p/original/x.png");
  });

  it("sends a YouTube cover through our own route, so the browser never calls YouTube", () => {
    expect(imageLoader({ src: "https://i.ytimg.com/vi/MONVPR1dnRQ/maxresdefault.jpg", width: 640 })).toBe(
      "/api/trailer-cover/MONVPR1dnRQ/maxresdefault?w=640",
    );
  });

  it("loads a local file as it is", () => {
    expect(imageLoader({ src: "/icon.svg", width: 32 })).toBe("/icon.svg?w=32");
  });
});
