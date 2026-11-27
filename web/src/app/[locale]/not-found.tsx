import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  const t = useTranslations("NotFound");
  const tc = useTranslations("Common");
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-8">
      <EmptyState title={t("title")} action={{ href: "/movies", label: tc("browseMovies") }}>
        {t("hint")}
      </EmptyState>
      <p className="mt-4 text-center">
        <Link href="/" className="text-gold-text underline underline-offset-2">
          {t("home")}
        </Link>
      </p>
    </div>
  );
}
