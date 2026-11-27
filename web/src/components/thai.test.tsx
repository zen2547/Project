import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Pagination } from "@/components/pagination";
import { RatingBadge } from "@/components/movie/rating-badge";
import { intlWrapper } from "@/test/intl";
import type { AuthFormState } from "@/lib/session/forms";

// A few key components in Thai (docs/web/SPEC-web-i18n.md → Tests). The default test render is English.

vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "dark", setTheme: vi.fn<() => void>() }) }));
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/movies/4",
  useRouter: () => ({ push: vi.fn<() => void>(), replace: vi.fn<() => void>(), refresh: vi.fn<() => void>() }),
}));
vi.mock("@/app/[locale]/movies/[id]/actions", () => ({
  setInWatchlist: vi.fn<() => Promise<{ ok: true }>>(async () => ({ ok: true })),
  setWatched: vi.fn<() => Promise<{ ok: true }>>(async () => ({ ok: true })),
  saveReview: vi.fn<() => Promise<object>>(async () => ({})),
  deleteReview: vi.fn<() => Promise<{ ok: true }>>(async () => ({ ok: true })),
}));

const { SiteHeader } = await import("./site-header");
const { SiteFooter } = await import("./site-footer");
const { LibraryButtons } = await import("@/app/[locale]/movies/[id]/library-buttons");
const { ReviewPanel } = await import("@/app/[locale]/movies/[id]/review-panel");
const { AuthForm } = await import("@/app/[locale]/(auth)/auth-form");
const { PersonView } = await import("@/components/people/person-view");

const th = { wrapper: intlWrapper("th") };
const SIGN_IN = "/sign-in?returnTo=%2Fmovies%2F4";

describe("Thai header and footer", () => {
  it("shows Thai navigation, the switch to English and the Thai sign-in", () => {
    render(<SiteHeader />, th);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "เลือกดู" })).toHaveAttribute("href", "/th/movies");
    expect(within(header).getByRole("link", { name: "Lumen หน้าแรก" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Switch to English" })).toHaveTextContent("EN");
    expect(within(header).getAllByRole("link", { name: "เข้าสู่ระบบ" }).length).toBeGreaterThan(0);
    expect(within(header).getByRole("button", { name: "เปลี่ยนเป็นธีมสว่าง" })).toBeInTheDocument();
    expect(within(header).getByRole("searchbox", { name: "ค้นหาหนังจากชื่อ" })).toBeInTheDocument();
    expect(within(header).queryByText("Browse")).not.toBeInTheDocument();
  });

  it("keeps the brand and the TMDB notice translated", () => {
    render(<SiteFooter />, th);
    expect(screen.getByText(/ไม่ได้รับการรับรองหรือสนับสนุนจาก TMDB/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เกี่ยวกับ Lumen" })).toBeInTheDocument();
    expect(screen.getByText("Lights. Camera. Your take.")).toBeInTheDocument();
  });
});

describe("Thai Movie page parts", () => {
  it("rates with the Community Rating wording and plain Thai counts", () => {
    render(<RatingBadge rating={{ average: 8.66, count: 12 }} size="lg" />, th);
    expect(screen.getByText("/ 10 · 12 รีวิว")).toBeInTheDocument();
    expect(screen.getByText("คะแนนจากสมาชิก 8.7 เต็ม 10 จาก 12 รีวิว")).toBeInTheDocument();
  });

  it("says there are no ratings yet", () => {
    render(<RatingBadge rating={null} />, th);
    expect(screen.getByText("ยังไม่มีคะแนน")).toBeInTheDocument();
  });

  it("labels the Watchlist and Watched buttons in Thai", () => {
    render(<LibraryButtons movieId={4} initial={{ inWatchlist: true, watched: false }} signInHref={SIGN_IN} />, th);
    expect(screen.getByRole("button", { name: "อยู่ในอยากดู" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "ทำเครื่องหมายว่าดูแล้ว" })).toBeInTheDocument();
  });

  it("asks a Guest to sign in to review, with Thai Score options", () => {
    render(<ReviewPanel movieId={4} member={false} myReview={null} signInHref={SIGN_IN} />, th);
    expect(screen.getByRole("heading", { name: "ให้คะแนนหนังเรื่องนี้" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เข้าสู่ระบบเพื่อเขียนรีวิว" })).toHaveAttribute("href", `/th${SIGN_IN}`);
    expect(screen.getByRole("radio", { name: "คะแนน 5 จาก 10" })).toBeDisabled();
  });

  it("counts the Comment with Western digits", async () => {
    render(<ReviewPanel movieId={4} member myReview={null} signInHref={SIGN_IN} />, th);
    await userEvent.type(screen.getByLabelText("ความเห็น (ไม่บังคับ)"), "ดีมาก");
    expect(screen.getByText("5 / 2,000")).toBeInTheDocument();
  });

  it("shows a Person's birth date with a Thai month and a Christian-era year", () => {
    render(
      <PersonView
        person={{ id: 4, name: "Christopher Nolan", photoUrl: null, bio: null, birthDate: "1970-07-30", filmography: [] }}
      />,
      th,
    );
    expect(screen.getByText("เกิดวันที่ 30 กรกฎาคม 1970")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ยังไม่มีหนังของคนนี้ในคลัง");
  });
});

describe("Thai auth form", () => {
  const failing = (state: AuthFormState) => async () => state;

  it("labels the fields and the button in Thai", () => {
    render(<AuthForm mode="sign-up" action={failing({})} returnTo="/" />, th);
    expect(screen.getByLabelText("อีเมล")).toBeInTheDocument();
    expect(screen.getByLabelText("รหัสผ่าน")).toBeInTheDocument();
    expect(screen.getByLabelText("ชื่อที่แสดง")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "สร้างบัญชี" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เข้าสู่ระบบ" })).toHaveAttribute("href", "/th/sign-in");
  });

  it("shows the API's wrong-credentials message in Thai", async () => {
    render(
      <AuthForm mode="sign-in" action={failing({ form: ["Invalid email or password"] })} returnTo="/" />,
      th,
    );
    await userEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  });

  it("shows field errors in Thai, and the generic one for a message it doesn't know", async () => {
    render(
      <AuthForm
        mode="sign-up"
        action={failing({ fields: { email: "Email already in use", displayName: "Something odd" } })}
        returnTo="/"
      />,
      th,
    );
    await userEvent.click(screen.getByRole("button", { name: "สร้างบัญชี" }));
    expect(await screen.findByText("อีเมลนี้ถูกใช้แล้ว")).toBeInTheDocument();
    expect(screen.getByText("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง")).toBeInTheDocument();
  });
});

describe("Thai pagination", () => {
  it("names the controls in Thai", () => {
    render(<Pagination page={2} limit={24} total={128} hrefFor={(p) => `/movies?page=${p}`} />, th);
    expect(screen.getByRole("navigation", { name: "การแบ่งหน้า" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "หน้าถัดไป" })).toHaveAttribute("href", "/th/movies?page=3");
    expect(screen.getByText("หน้า 2 จาก 6")).toBeInTheDocument();
  });
});
