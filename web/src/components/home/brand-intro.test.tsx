import { act, fireEvent, render } from "@testing-library/react";
import { BrandIntro } from "./brand-intro";

describe("BrandIntro (SPEC-web-home.md → Brand intro)", () => {
  it("shows the lockup and slogan, hidden from assistive tech", () => {
    const { container } = render(<BrandIntro />);
    const intro = container.firstElementChild!;

    expect(intro).toHaveAttribute("aria-hidden", "true");
    expect(intro).toHaveClass("brand-intro");
    expect(intro).toHaveTextContent("lumen");
    expect(intro).toHaveTextContent("Lights. Camera. Your take.");
    expect(intro).not.toHaveAttribute("data-skipped");
  });

  it.each([
    ["a key", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["a click", () => fireEvent.pointerDown(window)],
    ["the wheel", () => fireEvent.wheel(window)],
  ])("is skipped by %s", (_, interact) => {
    const { container } = render(<BrandIntro />);
    interact();
    expect(container.firstElementChild).toHaveAttribute("data-skipped", "true");
  });

  it("leaves once the cover has lifted, and a later click doesn't bring it back", () => {
    const { container } = render(<BrandIntro />);
    const intro = container.firstElementChild!;

    act(() => fireEvent.animationEnd(intro));
    expect(intro).toHaveAttribute("hidden");

    fireEvent.pointerDown(window);
    expect(intro).not.toHaveAttribute("data-skipped");
    expect(intro).toHaveAttribute("hidden");
  });

  it("ignores the end of an inner part's animation", () => {
    const { container } = render(<BrandIntro />);
    fireEvent.animationEnd(container.querySelector('[data-part="ring"]')!);
    expect(container.firstElementChild).not.toHaveAttribute("hidden");
  });
});
