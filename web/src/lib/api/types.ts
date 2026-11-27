// Named shapes from the API's OpenAPI document (generated: `pnpm --filter web api:types`).
// Pages import these instead of reaching into the generated schema.
import type { components } from "./schema";

type S = components["schemas"];

export type TokenPair = S["TokenPair"];
export type Profile = S["Profile"];
export type Certification = S["Certification"];
export type CommunityRating = S["CommunityRating"];
export type PageMeta = S["PageMeta"];

export type MovieList = S["MovieList"];
export type MovieListItem = S["MovieListItem"];
export type MoviePage = S["MoviePage"];
export type MovieCredits = S["MovieCredits"];
export type Credit = S["Credit"];
export type Genre = S["Genre"];

export type PersonPage = S["PersonPage"];
export type FilmographyEntry = PersonPage["filmography"][number];

export type Watchlist = S["Watchlist"];
export type WatchedList = S["WatchedList"];
export type MovieCardData = S["MovieCard"];
export type MyMovieState = S["MyMovieState"];

export type MovieReviews = S["MovieReviews"];
export type PublicReview = S["PublicReview"];
export type MyReview = S["MyReview"];
export type MyReviews = S["MyReviews"];
export type MyListedReview = S["MyListedReview"];

export type TmdbSearchItem = S["TmdbSearchItem"];

export type StreamingLink = S["StreamingLink"];
export type StreamingServiceRef = S["StreamingServiceRef"];
export type StreamingService = S["StreamingService"];
