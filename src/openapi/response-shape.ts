import type z from 'zod';

// Compile-time guard that a documented response schema matches what a route
// really returns, so the OpenAPI document can't drift from the code.
//
//   export type Checks = [
//     Expect<SameShape<typeof moviePageResponse, MoviesController['getPage']>>,
//   ];
//
// `pnpm build` fails if the schema and the controller's return type differ.

/** What JSON.stringify makes of T: Dates become ISO strings. */
export type Jsonified<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Jsonified<U>[]
    : T extends object
      ? { [K in keyof T]: Jsonified<T[K]> }
      : T;

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

type Returned<F> = F extends (...args: never[]) => infer R ? Awaited<R> : F;

/** `true` when the schema's output matches the handler's JSON response. */
export type SameShape<Schema extends z.ZodType, Handler> = Equal<
  Jsonified<z.output<Schema>>,
  Jsonified<Returned<Handler>>
>;

/** Fails to compile unless T is `true`. */
export type Expect<T extends true> = T;
