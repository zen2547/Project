import en from "../../../messages/en.json";
import th from "../../../messages/th.json";
import { apiMessageKey, type ApiMessageKey } from "./messages";

describe("apiMessageKey (SPEC-web-i18n → API error messages)", () => {
  it.each<[string, ApiMessageKey]>([
    ["Invalid email or password", "invalidCredentials"],
    ["Email already in use", "emailTaken"],
    ["Display Name already taken", "displayNameTaken"],
    ["displayName already in use", "displayNameTaken"],
    ["Use at least 8 characters", "passwordTooShort"],
    ["Too small: expected string to have >=8 characters", "passwordTooShort"],
    ["Keep the Comment under 2,000 characters", "reviewTooLong"],
    ["Too big: expected string to have <=2000 characters", "reviewTooLong"],
    ["ThrottlerException: Too Many Requests", "rateLimited"],
    ["Movie not found", "notFound"],
    ["You have no Review on this Movie", "generic"],
    ["Can't reach Lumen right now. Try again in a moment.", "unreachable"],
    ["Can't reach the Lumen API. Is it running?", "unreachable"],
    ["Enter a valid email address", "validEmail"],
    ["Enter your password", "enterPassword"],
    ["Use 2 to 40 characters", "displayNameLength"],
    ["Pick a Score", "pickScore"],
    ["TMDB has no film with that id", "tmdbNotFound"],
    ["This film has no release date on TMDB yet", "tmdbNoReleaseDate"],
    ["Too many films added. Try again in a minute", "tmdbRateLimited"],
    ["Too many searches. Try again in a minute", "tmdbRateLimited"],
    ["Adding from TMDB isn't set up on this server", "tmdbNotSetUp"],
    ["TMDB isn't answering right now. Try again in a moment", "tmdbUnreachable"],
  ])("%s → %s", (message, key) => expect(apiMessageKey(message)).toBe(key));

  it("falls back to the generic message for anything it doesn't know", () => {
    expect(apiMessageKey("Internal server error")).toBe("generic");
    expect(apiMessageKey("")).toBe("generic");
    expect(apiMessageKey(undefined)).toBe("generic");
    expect(apiMessageKey(null)).toBe("generic");
  });

  it("every key exists in the Errors namespace of both languages", () => {
    const keys: ApiMessageKey[] = [
      "generic", "invalidCredentials", "emailTaken", "displayNameTaken", "passwordTooShort", "reviewTooLong",
      "rateLimited", "notFound", "unreachable", "validEmail", "enterPassword", "displayNameLength", "pickScore",
      "tmdbNotFound", "tmdbNoReleaseDate", "tmdbRateLimited", "tmdbNotSetUp", "tmdbUnreachable",
    ];
    for (const messages of [en, th]) {
      for (const key of keys) expect(messages.Errors[key]).toBeTruthy();
    }
    expect(th.Errors.generic).toBe("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง");
  });
});
