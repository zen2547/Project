import { ApiError, fieldErrors, isApiError, kindForStatus, messagesFrom } from "./errors";

describe("ApiError", () => {
  it.each([
    [400, "bad-request"],
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "not-found"],
    [409, "conflict"],
    [500, "server"],
    [0, "network"],
  ] as const)("maps %i to %s", (status, kind) => {
    expect(kindForStatus(status)).toBe(kind);
    expect(new ApiError(status, ["x"]).kind).toBe(kind);
  });

  it("is recognised by isApiError, optionally by kind", () => {
    const e = new ApiError(404, ["Movie not found"]);
    expect(isApiError(e)).toBe(true);
    expect(isApiError(e, "not-found")).toBe(true);
    expect(isApiError(e, "conflict")).toBe(false);
    expect(isApiError(new Error("x"))).toBe(false);
  });
});

describe("messagesFrom", () => {
  it("reads a single message or a list", () => {
    expect(messagesFrom({ message: "Email already in use" }, 409)).toEqual(["Email already in use"]);
    expect(messagesFrom({ message: ["a", "b"] }, 400)).toEqual(["a", "b"]);
  });

  it("falls back for unknown bodies", () => {
    expect(messagesFrom("oops", 502)).toEqual(["The ReelRate API had a problem. Try again."]);
    expect(messagesFrom(null, 418)).toEqual(["Request failed (418)."]);
  });
});

describe("fieldErrors", () => {
  it("puts field-prefixed messages under their field and the rest under form", () => {
    const result = fieldErrors(["email: Invalid email", "displayName: Too short", "Something else"], [
      "email",
      "password",
      "displayName",
    ]);
    expect(result.fields).toEqual({ email: "Invalid email", displayName: "Too short" });
    expect(result.form).toEqual(["Something else"]);
  });
});
