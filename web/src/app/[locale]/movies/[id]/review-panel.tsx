"use client";

import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ScorePicker } from "@/components/review/score-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteReview, saveReview, type ReviewFormState } from "./actions";

const MAX = 2000;
const WARN = 1900;

type MyReview = { score: number; comment: string | null };
type Props = {
  movieId: number;
  /** false for a Guest. */
  member: boolean;
  myReview: MyReview | null;
  signInHref: string;
};

const draftKey = (movieId: number) => `reelrate:review-draft:${movieId}`;
type Draft = { score: number | null; comment: string };

function readDraft(movieId: number): Draft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(movieId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
function writeDraft(movieId: number, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(draftKey(movieId), JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey(movieId));
  } catch {
    /* private mode: the draft just isn't kept */
  }
}

/** "Your Review" on the Movie page (SPEC-web-reviews). */
export function ReviewPanel({ movieId, member, myReview, signInHref }: Props) {
  const [editing, setEditing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  if (!member) {
    return (
      <section
        aria-labelledby="your-review"
        className="flex flex-col gap-3 rounded-md border border-input p-4"
      >
        <h3 id="your-review" className="text-base font-semibold">
          Rate this Movie
        </h3>
        <ScorePicker name="guest-score" value={null} disabled />
        <Link href={signInHref} className={buttonVariants({ className: "w-fit" })}>
          Sign in to write a Review
        </Link>
      </section>
    );
  }

  if (myReview && !editing) {
    return (
      <section
        aria-labelledby="your-review"
        className="flex flex-col gap-3 rounded-md border border-input bg-card p-4"
      >
        <div className="flex items-center gap-2">
          <h3
            id="your-review"
            ref={headingRef}
            tabIndex={-1}
            className="text-base font-semibold outline-none"
          >
            Your Review
          </h3>
          <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full bg-primary px-2 text-sm font-semibold text-primary-foreground tabular-nums">
            <span className="sr-only">{`Score ${myReview.score} of 10`}</span>
            <span aria-hidden="true">{myReview.score}</span>
          </span>
        </div>
        {myReview.comment ? (
          <p className="max-w-[65ch] whitespace-pre-line">{myReview.comment}</p>
        ) : (
          <p className="text-sm text-muted-foreground">No Comment.</p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <DeleteReview movieId={movieId} />
        </div>
      </section>
    );
  }

  return (
    <ReviewForm
      key={myReview ? `edit-${myReview.score}` : "new"}
      movieId={movieId}
      existing={myReview}
      signInHref={signInHref}
      onDone={() => setEditing(false)}
    />
  );
}

function ReviewForm({
  movieId,
  existing,
  signInHref,
  onDone,
}: {
  movieId: number;
  existing: MyReview | null;
  signInHref: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ReviewFormState, FormData>(
    saveReview.bind(null, movieId),
    {},
  );
  const [score, setScore] = useState<number | null>(existing?.score ?? null);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [restored, setRestored] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // A half-written Review survives a trip to Sign in (Flow D).
  useEffect(() => {
    const draft = readDraft(movieId);
    if (!draft) return;
    // sessionStorage only exists in the browser, so the draft can only be applied after hydration.
    // oxlint-disable-next-line react/set-state-in-effect
    setScore(draft.score);
    setComment(draft.comment);
    setRestored(true);
  }, [movieId]);

  useEffect(() => {
    if (state.signedOut) {
      writeDraft(movieId, { score, comment });
      router.push(signInHref);
    } else if (state.status === "saved") {
      writeDraft(movieId, null);
      toast.success("Review saved");
      onDone();
    }
    // Only react to a new action result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const length = comment.length;
  const tooLong = length > MAX;

  return (
    <form
      action={formAction}
      aria-labelledby="your-review"
      className="flex flex-col gap-4 rounded-md border border-input bg-card p-4"
    >
      <h3 id="your-review" ref={headingRef} tabIndex={-1} className="text-base font-semibold outline-none">
        {existing ? "Edit your Review" : "Your Review"}
      </h3>
      {restored && (
        <p role="status" className="text-sm text-muted-foreground">
          We kept what you were writing.
        </p>
      )}
      <ScorePicker name="score" value={score} onChange={setScore} />
      {state.fieldErrors?.score && (
        <p className="-mt-2 text-sm text-destructive">{state.fieldErrors.score}</p>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="review-comment" className="text-sm font-medium">
          Comment (optional)
        </label>
        <textarea
          id="review-comment"
          name="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          placeholder="What did you think?"
          aria-invalid={tooLong || Boolean(state.fieldErrors?.comment)}
          aria-describedby="review-comment-count"
          className="min-h-24 w-full rounded-sm border border-input bg-secondary p-3 text-base focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-2 aria-invalid:border-destructive"
        />
        <div className="flex justify-between gap-2 text-xs">
          <span className="text-destructive">
            {tooLong ? "Comment is longer than 2,000 characters" : state.fieldErrors?.comment}
          </span>
          <span
            id="review-comment-count"
            className={length > WARN ? "text-destructive tabular-nums" : "text-muted-foreground tabular-nums"}
          >
            {length.toLocaleString("en-GB")} / 2,000
          </span>
        </div>
      </div>
      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">
            {state.error}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" pending={pending} disabled={!score || tooLong}>
          {existing ? "Save changes" : "Post Review"}
        </Button>
        {existing && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function DeleteReview({ movieId }: { movieId: number }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const confirm = () =>
    startTransition(async () => {
      const result = await deleteReview(movieId);
      setOpen(false);
      if (result.ok) {
        toast.success("Review deleted. The Movie stays Watched.");
        router.refresh();
      } else toast.error("Couldn't delete your Review. Try again.");
    });

  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Delete your Review?</DialogTitle>
          <DialogDescription>
            Your Score will be removed from the Community Rating. The Movie stays in your Watched list.
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" autoFocus>
                Cancel
              </Button>
            </DialogClose>
            <Button variant="destructive" pending={pending} onClick={confirm}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
