import { unwrap } from "./client";
import { isApiError } from "./errors";

const ok = <T,>(data: T) => Promise.resolve({ data, response: new Response(null, { status: 200 }) });
const fail = (status: number, error: unknown) =>
  Promise.resolve({ error, response: new Response(null, { status }) });

describe("unwrap", () => {
  it("returns the data of a successful call", async () => {
    await expect(unwrap(ok({ id: 4 }))).resolves.toEqual({ id: 4 });
  });

  it.each([
    [400, { message: ["email: Invalid email address"] }, "bad-request"],
    [401, { message: "Invalid email or password" }, "unauthorized"],
    [404, { message: "Movie not found" }, "not-found"],
    [409, { message: "Email already in use" }, "conflict"],
  ] as const)("turns a %i into a typed ApiError", async (status, body, kind) => {
    const error = await unwrap(fail(status, body)).catch((e: unknown) => e);
    expect(isApiError(error, kind)).toBe(true);
  });

  it("turns a fetch that never reached the API into a network error", async () => {
    const error = await unwrap(Promise.reject(new TypeError("fetch failed"))).catch((e: unknown) => e);
    expect(isApiError(error, "network")).toBe(true);
  });
});

