// The parts of TMDB's v3 responses the Import reads. Fields TMDB may leave
// out are optional or nullable, so the mappers must cope with them.
// https://developer.themoviedb.org/reference

export type TmdbCast = {
  id: number;
  name: string;
  character?: string | null;
  order: number;
};

export type TmdbCrew = {
  id: number;
  name: string;
  job?: string | null;
  department?: string | null;
};

export type TmdbVideo = {
  key: string;
  name?: string | null;
  site?: string | null;
  type?: string | null;
  official?: boolean | null;
};

export type TmdbReleaseDates = {
  results?: {
    iso_3166_1: string;
    release_dates?: { certification?: string | null }[];
  }[];
};

export type TmdbTranslations = {
  translations?: {
    iso_639_1: string;
    data?: { title?: string | null; overview?: string | null };
  }[];
};

export type TmdbProvider = {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
};

// One country of `watch/providers.results` (data from JustWatch).
export type TmdbWatchRegion = {
  link?: string | null;
  flatrate?: TmdbProvider[];
  free?: TmdbProvider[];
  ads?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
};

// GET /movie/{id}?append_to_response=credits,keywords,videos,images,release_dates,translations,watch/providers
export type TmdbMovie = {
  id: number;
  title: string;
  release_date?: string | null;
  runtime?: number | null;
  overview?: string | null;
  poster_path?: string | null;
  genres?: { id: number; name: string }[];
  credits?: { cast?: TmdbCast[]; crew?: TmdbCrew[] };
  keywords?: { keywords?: { id: number; name: string }[] };
  videos?: { results?: TmdbVideo[] };
  images?: { backdrops?: { file_path: string }[] };
  release_dates?: TmdbReleaseDates;
  translations?: TmdbTranslations;
  'watch/providers'?: { results?: Record<string, TmdbWatchRegion> };
};

// GET /person/{id}
export type TmdbPerson = {
  id: number;
  name: string;
  biography?: string | null;
  birthday?: string | null;
  profile_path?: string | null;
};

// GET /movie/top_rated?page=N (also popular, now_playing, discover, search)
export type TmdbMoviePage = {
  page: number;
  total_pages: number;
  results: { id: number }[];
};

// GET /genre/movie/list?language=th
export type TmdbGenreList = { genres: { id: number; name: string }[] };

// GET /search/movie?query=…&page=N
export type TmdbSearchResult = {
  id: number;
  title: string;
  release_date?: string | null;
  poster_path?: string | null;
};
export type TmdbSearchPage = {
  page: number;
  total_pages: number;
  results: TmdbSearchResult[];
};
