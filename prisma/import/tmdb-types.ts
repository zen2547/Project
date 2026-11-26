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

// GET /movie/{id}?append_to_response=credits,keywords,videos,images,release_dates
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
};

// GET /person/{id}
export type TmdbPerson = {
  id: number;
  name: string;
  biography?: string | null;
  birthday?: string | null;
  profile_path?: string | null;
};

// GET /movie/top_rated?page=N
export type TmdbMoviePage = {
  page: number;
  total_pages: number;
  results: { id: number }[];
};
