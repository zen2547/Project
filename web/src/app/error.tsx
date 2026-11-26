"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Next 16.4 passes `retry` (re-fetch and re-render the segment). No stack traces on screen.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-8">
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-destructive p-6">
        <h1 className="text-xl font-semibold">Something went wrong loading this page</h1>
        <p className="text-muted-foreground">Check that the ReelRate API is running, then try again.</p>
        <Button variant="secondary" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
