import { vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const post = vi.fn<(path: string, init?: unknown) => Promise<unknown>>();
const setSession = vi.fn<(tokens: unknown) => Promise<void>>();
const clearSession = vi.fn<() => Promise<void>>();
const getRefreshToken = vi.fn<() => Promise<string | null>>();
// next-intl's redirect: English paths stay as they are, Thai ones get the /th prefix (ADR 0004).
const redirect = vi.fn<(to: { href: string; locale: string }) => never>(({ href, locale }) => {
  throw new Error(`REDIRECT:${locale === "th" ? `/th${href === "/" ? "" : href}` : href}`);
});

vi.mock("@/lib/api/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/errors")>("@/lib/api/errors");
  return {
    publicApi: { POST: (path: string, init?: unknown) => post(path, init) },
    // Mirror the real unwrap: resolve data or throw the ApiError the fake call carries.
    unwrap: async (p: Promise<{ data?: unknown; error?: ApiError }>) => {
      const r = await p;
      if (r.error) throw r.error;
      return r.data;
    },
    ApiError: actual.ApiError,
  };
});
vi.mock("@/lib/session/server", () => ({ setSession, clearSession, getRefreshToken }));
vi.mock("@/i18n/navigation", () => ({ redirect }));

const { signIn, signUp, signOut } = await import("./actions");
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const tokens = { accessToken: "a", refreshToken: "r", expiresIn: 900 };

beforeEach(() => vi.clearAllMocks());

describe("signIn", () => {
  it("sets the session and goes back to a safe returnTo", async () => {
    post.mockResolvedValueOnce({ data: tokens });
    await expect(signIn("en", {}, form({ email: "palm@example.com", password: "secret123", returnTo: "/movies/4" }))).rejects.toThrow(
      "REDIRECT:/movies/4",
    );
    expect(setSession).toHaveBeenCalledWith(tokens);
  });

  it("ignores an off-site returnTo", async () => {
    post.mockResolvedValueOnce({ data: tokens });
    await expect(signIn("en", {}, form({ email: "a@b.co", password: "x", returnTo: "https://evil.example" }))).rejects.toThrow("REDIRECT:/");
  });

  it("shows the API's single wrong-credentials message and keeps the email (not the password)", async () => {
    post.mockResolvedValueOnce({ error: new ApiError(401, ["Invalid email or password"]) });
    const state = await signIn("en", {}, form({ email: "palm@example.com", password: "wrong" }));
    expect(state).toEqual({ form: ["Invalid email or password"], values: { email: "palm@example.com" } });
    expect(setSession).not.toHaveBeenCalled();
  });

  it("validates before calling the API", async () => {
    const state = await signIn("en", {}, form({ email: "not-an-email", password: "" }));
    expect(state.fields?.email).toBe("Enter a valid email address");
    expect(state.fields?.password).toBe("Enter your password");
    expect(post).not.toHaveBeenCalled();
  });
});

describe("signUp", () => {
  const valid = { email: "new@example.com", password: "secret123", displayName: "New Member" };

  it("registers, signs in straight away and redirects", async () => {
    post.mockResolvedValueOnce({ data: { id: 9 } }).mockResolvedValueOnce({ data: tokens });
    await expect(signUp("en", {}, form(valid))).rejects.toThrow("REDIRECT:/");
    expect(post).toHaveBeenNthCalledWith(1, "/auth/register", { body: valid });
    expect(setSession).toHaveBeenCalledWith(tokens);
  });

  it('puts "Email already in use" under the email field', async () => {
    post.mockResolvedValueOnce({ error: new ApiError(409, ["Email already in use"]) });
    const state = await signUp("en", {}, form(valid));
    expect(state.fields).toEqual({ email: "Email already in use" });
  });

  it("sends the Member to Sign in with a notice if the automatic sign-in fails", async () => {
    post.mockResolvedValueOnce({ data: { id: 9 } }).mockResolvedValueOnce({ error: new ApiError(500, ["boom"]) });
    await expect(signUp("en", {}, form({ ...valid, returnTo: "/movies/4" }))).rejects.toThrow(
      "REDIRECT:/sign-in?created=1&returnTo=%2Fmovies%2F4",
    );
  });

  it("checks the password length and Display Name", async () => {
    const state = await signUp("en", {}, form({ email: "a@b.co", password: "short", displayName: "x" }));
    expect(state.fields).toEqual({ password: "Use at least 8 characters", displayName: "Use 2 to 40 characters" });
  });
});

describe("signOut", () => {
  it("revokes the refresh token, clears the cookies and goes Home", async () => {
    getRefreshToken.mockResolvedValueOnce("r");
    post.mockResolvedValueOnce({ data: undefined });
    await expect(signOut("en")).rejects.toThrow("REDIRECT:/");
    expect(post).toHaveBeenCalledWith("/auth/logout", { body: { refreshToken: "r" } });
    expect(clearSession).toHaveBeenCalled();
  });

  it("stays in Thai: Sign out from a Thai page lands on the Thai Home", async () => {
    getRefreshToken.mockResolvedValueOnce(null);
    await expect(signOut("th")).rejects.toThrow("REDIRECT:/th");
  });

  it("still signs out locally when the API call fails", async () => {
    getRefreshToken.mockResolvedValueOnce("r");
    post.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(signOut("en")).rejects.toThrow("REDIRECT:/");
    expect(clearSession).toHaveBeenCalled();
  });
});
