// A YouTube trailer cover, fetched by our server (docs/DEPLOY.md → Images). The browser only ever
// talks to our origin before play (SPEC-web-movie rule 5). Only YouTube's two cover files for a
// well-formed video id are served; the response is cached for a day.
const VIDEO_ID = /^[\w-]{11}$/;
const NAMES = new Set(["maxresdefault", "hqdefault"]);

export async function GET(_request: Request, { params }: RouteContext<"/api/trailer-cover/[id]/[name]">) {
  const { id, name } = await params;
  if (!VIDEO_ID.test(id) || !NAMES.has(name)) return new Response(null, { status: 400 });

  const upstream = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`).catch(() => null);
  if (!upstream?.ok || !upstream.body) return new Response(null, { status: upstream?.status === 404 ? 404 : 502 });

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
