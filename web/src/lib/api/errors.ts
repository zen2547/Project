// The API answers every error as `{ message: string | string[] }` (CAPABILITY-MAP: API conventions).
// ApiError turns that into one typed shape the pages and forms can branch on.

export type ApiErrorKind = "bad-request" | "unauthorized" | "forbidden" | "not-found" | "conflict" | "server" | "network";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[], kind?: ApiErrorKind) {
    super(messages[0] ?? `API error ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.messages = messages;
    this.kind = kind ?? kindForStatus(status);
  }
}

export function kindForStatus(status: number): ApiErrorKind {
  switch (status) {
    case 400:
      return "bad-request";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not-found";
    case 409:
      return "conflict";
    default:
      return status === 0 ? "network" : "server";
  }
}

/** Reads `{ message }` from an error body; anything else becomes a generic message. */
export function messagesFrom(body: unknown, status: number): string[] {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message: unknown }).message;
    if (typeof message === "string") return [message];
    if (Array.isArray(message) && message.every((m) => typeof m === "string")) return message;
  }
  return [status >= 500 ? "The ReelRate API had a problem. Try again." : `Request failed (${status}).`];
}

export function isApiError(error: unknown, kind?: ApiErrorKind): error is ApiError {
  return error instanceof ApiError && (kind === undefined || error.kind === kind);
}

/**
 * Splits 400 messages by field for forms. The API's Zod messages look like "email: Invalid email";
 * anything without a known field prefix goes to `form`.
 */
export function fieldErrors<F extends string>(
  messages: string[],
  fields: readonly F[],
): { fields: Partial<Record<F, string>>; form: string[] } {
  const result: { fields: Partial<Record<F, string>>; form: string[] } = { fields: {}, form: [] };
  for (const message of messages) {
    const match = /^([a-zA-Z]+)\s*[:-]\s*(.+)$/.exec(message);
    const field = match?.[1] as F | undefined;
    if (field && fields.includes(field) && !result.fields[field]) result.fields[field] = match![2];
    else result.form.push(message);
  }
  return result;
}
