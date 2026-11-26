import { SearchIcon } from "lucide-react";

// A plain GET form: works without JavaScript and lands on Browse with ?q=.
export function SiteSearch({ className, id = "site-search" }: { className?: string; id?: string }) {
  return (
    <search className={className}>
      <form action="/movies" className="relative">
        <label htmlFor={id} className="sr-only">
          Search Movies by title
        </label>
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id={id}
          name="q"
          type="search"
          placeholder="Search Movies by title"
          maxLength={100}
          className="h-10 w-full rounded-sm border border-input bg-secondary pr-3 pl-9 text-base placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
        />
      </form>
    </search>
  );
}
