import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { SetMyServicesResult } from "./actions";

const setMyServices = vi.fn<(ids: number[]) => Promise<SetMyServicesResult>>();
const toastError = vi.fn<(m: string) => void>();

vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m), success: vi.fn<(m: string) => void>() } }));
vi.mock("./actions", () => ({ setMyServices }));

const { MyServicesCard } = await import("./my-services-card");

const services = [
  { id: 1, name: "Netflix", logoUrl: null },
  { id: 2, name: "Disney+", logoUrl: "https://image.tmdb.org/t/p/original/d.jpg" },
  { id: 3, name: "Viu", logoUrl: null },
];

beforeEach(() => vi.clearAllMocks());

describe("MyServicesCard", () => {
  it("shows every Streaming Service as a toggle chip, pressed for the Member's own", () => {
    render(<MyServicesCard services={services} initialIds={[2]} />);
    expect(screen.getByRole("heading", { name: "My apps" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Disney+" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Netflix" })).toHaveAttribute("aria-pressed", "false");
  });

  it("flips at once and saves the whole set", async () => {
    setMyServices.mockResolvedValue({ ok: true, serviceIds: [2, 1] });
    render(<MyServicesCard services={services} initialIds={[2]} />);
    await userEvent.click(screen.getByRole("button", { name: "Netflix" }));
    expect(screen.getByRole("button", { name: "Netflix" })).toHaveAttribute("aria-pressed", "true");
    expect(setMyServices).toHaveBeenCalledWith([2, 1]);
    await userEvent.click(screen.getByRole("button", { name: "Disney+" }));
    expect(setMyServices).toHaveBeenLastCalledWith([1]);
    expect(screen.getByRole("button", { name: "Disney+" })).toHaveAttribute("aria-pressed", "false");
  });

  it("flips back with a toast when the save fails", async () => {
    setMyServices.mockResolvedValue({ ok: false, reason: "failed" });
    render(<MyServicesCard services={services} initialIds={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Viu" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Viu" })).toHaveAttribute("aria-pressed", "false"));
    expect(toastError).toHaveBeenCalledWith("Couldn't save your apps. Try again.");
  });

  it("an optimistic flip is visible while the call is still running", async () => {
    let finish!: (r: SetMyServicesResult) => void;
    setMyServices.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<MyServicesCard services={services} initialIds={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Netflix" }));
    expect(screen.getByRole("button", { name: "Netflix" })).toHaveAttribute("aria-pressed", "true");
    finish({ ok: true, serviceIds: [1] });
    await waitFor(() => expect(toastError).not.toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Netflix" })).toHaveAttribute("aria-pressed", "true");
  });
});
