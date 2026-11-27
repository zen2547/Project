import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import en from "../../messages/en.json";
import { CLIENT_NAMESPACES, clientMessages } from "@/lib/client-messages";

const SRC = join(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("client messages", () => {
  it("cover every namespace a Client Component reads", () => {
    // Files that run in the browser: "use client" ones, plus the RatingBadge they render.
    const clientFiles = sourceFiles(SRC).filter((file) => {
      const text = readFileSync(file, "utf8");
      return /^["']use client["']/m.test(text) || file.endsWith("rating-badge.tsx");
    });
    const used = new Set<string>();
    for (const file of clientFiles) {
      for (const match of readFileSync(file, "utf8").matchAll(/useTranslations\(\s*["'](\w+)["']\s*\)/g)) {
        used.add(match[1]);
      }
    }
    // useApiMessage (lib/api/messages.ts) reads Errors for whoever calls it.
    expect([...used].filter((ns) => !(CLIENT_NAMESPACES as readonly string[]).includes(ns))).toEqual([]);
    expect(CLIENT_NAMESPACES.filter((ns) => !(ns in en))).toEqual([]);
  });

  it("leaves server-only namespaces out", () => {
    const sent = Object.keys(clientMessages(en));
    expect(sent).toContain("ReviewPanel");
    expect(sent).not.toContain("About");
    expect(sent).not.toContain("MoviePage");
  });
});
