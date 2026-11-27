import { NextRequest, NextResponse } from "next/server";
import { continueWithI18n } from "./continue-with-i18n";

const OVERRIDES = "x-middleware-override-headers";

describe("continueWithI18n (proxy.ts: next-intl + session refresh)", () => {
  it("keeps next-intl's rewrite and NEXT_LOCALE cookie", () => {
    const i18n = NextResponse.rewrite(new URL("http://localhost:3001/en/movies"));
    i18n.cookies.set("NEXT_LOCALE", "en");
    const res = continueWithI18n(i18n)();
    expect(res.headers.get("x-middleware-rewrite")).toBe("http://localhost:3001/en/movies");
    expect(res.cookies.get("NEXT_LOCALE")?.value).toBe("en");
  });

  it("continues without a rewrite when next-intl had none", () => {
    const res = continueWithI18n(NextResponse.next())();
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("passes the refreshed cookies to this render and keeps next-intl's request headers", () => {
    const original = new NextRequest("http://localhost:3001/th/movies");
    const i18nHeaders = new Headers(original.headers);
    i18nHeaders.set("x-next-intl-locale", "th");
    const i18n = NextResponse.next({ request: { headers: i18nHeaders } });

    const refreshed = new Headers(original.headers);
    refreshed.set("cookie", "rr_access=new");
    const res = continueWithI18n(i18n)({ request: { headers: refreshed } });

    const names = res.headers.get(OVERRIDES)?.split(",") ?? [];
    expect(names).toEqual(expect.arrayContaining(["cookie", "x-next-intl-locale"]));
    expect(res.headers.get("x-middleware-request-cookie")).toBe("rr_access=new");
    expect(res.headers.get("x-middleware-request-x-next-intl-locale")).toBe("th");
  });
});
