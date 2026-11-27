"use client";

import { useTranslations } from "next-intl";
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
import { apiMessageKey, useApiMessage } from "@/lib/api/messages";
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
  const t = useTranslations("ReviewPanel");
  const ts = useTranslations("ScorePicker");
  const [editing, setEditing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  if (!member) {
    return (
      <section
        aria-labelledby="your-review"
        className="flex flex-col gap-3 rounded-md border border-input p-4"
      >
        <h3 id="your-review" className="text-base font-semibold">
          {t("rateThis")}
        </h3>
        <ScorePicker name="guest-score" value={null} disabled />
        <Link href={signInHref} className={buttonVariants({ className: "w-fit" })}>
          {t("signInToReview")}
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
            {t("yourReview")}
          </h3>
          <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full bg-primary px-2 text-sm font-semibold text-primary-foreground tabular-nums">
            <span className="sr-only">{ts("option", { score: myReview.score })}</span>
            <span aria-hidden="true">{myReview.score}</span>
          </span>
        </div>
        {myReview.comment ? (
          <p className="max-w-[65ch] whitespace-pre-line">{myReview.comment}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("noComment")}</p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {t("edit")}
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
  const t = useTranslations("ReviewPanel");
  const errors = useTranslations("Errors");
  const message = useApiMessage();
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
      toast.success(t("saved"));
      onDone();
    }
    // Only react to a new action result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const saveError = (apiText?: string) => {
    const key = apiMessageKey(apiText);
    return key === "generic" ? t("saveFailed") : t("saveFailedWith", { reason: errors(key) });
  };
  const length = comment.length;
  const tooLong = length > MAX;

  return (
    <form
      action={formAction}
      aria-labelledby="your-review"
      className="flex flex-col gap-4 rounded-md border border-input bg-card p-4"
    >
      <h3 id="your-review" ref={headingRef} tabIndex={-1} className="text-base font-semibold outline-none">
        {existing ? t("editYourReview") : t("yourReview")}
      </h3>
      {restored && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("kept")}
        </p>
      )}
      <ScorePicker name="score" value={score} onChange={setScore} />
      {state.fieldErrors?.score && (
        <p className="-mt-2 text-sm text-destructive">{message(state.fieldErrors.score)}</p>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor="review-comment" className="text-sm font-medium">
          {t("commentLabel")}
        </label>
        <textarea
          id="review-comment"
          name="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          placeholder={t("commentPlaceholder")}
          aria-invalid={tooLong || Boolean(state.fieldErrors?.comment)}
          aria-describedby="review-comment-count"
          className="min-h-24 w-full rounded-sm border border-input bg-secondary p-3 text-base focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-2 aria-invalid:border-destructive"
        />
        <div className="flex justify-between gap-2 text-xs">
          <span className="text-destructive">
            {tooLong ? t("tooLong") : state.fieldErrors?.comment && message(state.fieldErrors.comment)}
          </span>
          <span
            id="review-comment-count"
            className={length > WARN ? "text-destructive tabular-nums" : "text-muted-foreground tabular-nums"}
          >
            {t("counter", { count: length })}
          </span>
        </div>
      </div>
      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">
            {saveError(state.error.message)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" pending={pending} disabled={!score || tooLong}>
          {existing ? t("save") : t("post")}
        </Button>
        {existing && (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}

function DeleteReview({ movieId }: { movieId: number }) {
  const t = useTranslations("ReviewPanel");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const confirm = () =>
    startTransition(async () => {
      const result = await deleteReview(movieId);
      setOpen(false);
      if (result.ok) {
        toast.success(t("deleted"));
        router.refresh();
      } else toast.error(t("deleteFailed"));
    });

  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        {t("delete")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}>
          <DialogTitle>{t("deleteTitle")}</DialogTitle>
          <DialogDescription>
            {t("deleteBody")}
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" autoFocus>
                {t("cancel")}
              </Button>
            </DialogClose>
            <Button variant="destructive" pending={pending} onClick={confirm}>
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
