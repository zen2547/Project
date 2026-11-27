import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  children?: ReactNode;
  action?: { href: string; label: string };
  className?: string;
};

// One line saying what's missing, one hint, at most one action (design-tokens: EmptyState).
export function EmptyState({ title, children, action, className }: Props) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center gap-3 rounded-md border border-dashed border-input px-6 py-10 text-center",
        className,
      )}
    >
      <span className="size-11 rounded-full bg-secondary" aria-hidden="true" />
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="max-w-[40ch] text-sm text-muted-foreground">{children}</div>}
      {action && (
        <Link href={action.href} className={buttonVariants({ variant: "secondary" })}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
