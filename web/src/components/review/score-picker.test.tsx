import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ScorePicker } from "./score-picker";

function Harness({ initial = null }: { initial?: number | null }) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <>
      <ScorePicker value={value} onChange={setValue} />
      <output>{value ?? "none"}</output>
    </>
  );
}

describe("ScorePicker", () => {
  it("announces every option as 'Score N of 10' inside a group named Score", () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Score" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.getByRole("radio", { name: "Score 7 of 10" })).toBeInTheDocument();
  });

  it("picks a Score by click", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("radio", { name: "Score 9 of 10" }));
    expect(screen.getByRole("status")).toHaveTextContent("9");
  });

  it("moves with the arrow keys", async () => {
    render(<Harness initial={7} />);
    const user = userEvent.setup();
    screen.getByRole("radio", { name: "Score 7 of 10" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("status")).toHaveTextContent("8");
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent("6");
  });

  it("can't be changed when disabled (a Guest)", async () => {
    render(<ScorePicker value={null} disabled />);
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
  });
});
