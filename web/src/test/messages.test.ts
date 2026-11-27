import en from "../../messages/en.json";
import th from "../../messages/th.json";

// docs/web/SPEC-web-i18n.md → Success Criteria: en.json and th.json have the same keys, and every
// message takes the same ICU arguments (so a Thai sentence can't forget `{name}` or invent one).

type Tree = { [key: string]: string | Tree };

/** "Nav.browse" for every string leaf, recursively. */
function leaves(tree: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[path] = value;
    else Object.assign(out, leaves(value, path));
  }
  return out;
}

/** Index of the `}` that closes the `{` at `open`. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  throw new Error(`Unbalanced braces in: ${text}`);
}

/** The argument names in an ICU message, including those inside plural/select branches. */
export function icuArguments(message: string): string[] {
  const names = new Set<string>();
  const walk = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      if (text[i] !== "{") continue;
      const end = closing(text, i);
      const body = text.slice(i + 1, end);
      const [name, type, ...rest] = body.split(",");
      names.add(name.trim());
      if (type && /^\s*(plural|select|selectordinal)\s*$/.test(type)) {
        // "one {# Movie} other {# Movies}": walk each branch's text, not the branch braces.
        const branches = rest.join(",");
        for (let j = 0; j < branches.length; j++) {
          if (branches[j] !== "{") continue;
          const branchEnd = closing(branches, j);
          walk(branches.slice(j + 1, branchEnd));
          j = branchEnd;
        }
      }
      i = end;
    }
  };
  walk(message);
  return [...names].sort();
}

const english = leaves(en);
const thai = leaves(th);

describe("message files", () => {
  it("th.json has exactly the keys of en.json", () => {
    expect(Object.keys(thai).sort()).toEqual(Object.keys(english).sort());
  });

  it("every message takes the same ICU arguments in both languages", () => {
    const mismatches = Object.keys(english)
      .filter((key) => thai[key] !== undefined)
      .filter((key) => icuArguments(english[key]).join() !== icuArguments(thai[key]).join())
      .map((key) => `${key}: en {${icuArguments(english[key])}} vs th {${icuArguments(thai[key])}}`);
    expect(mismatches).toEqual([]);
  });

  it("no message is empty", () => {
    expect(Object.entries({ ...english, ...thai }).filter(([, value]) => value.trim() === "")).toEqual([]);
  });

  it("reads plural arguments, including the ones inside branches", () => {
    expect(icuArguments("{count, plural, one {# Movie} other {# Movies}}")).toEqual(["count"]);
    expect(icuArguments("Hi {name}, {n, plural, one {{thing} is} other {# are}}")).toEqual(["n", "name", "thing"]);
    expect(icuArguments("No arguments, only <b>tags</b>")).toEqual([]);
  });
});
