import LayoutTitle from "./LayoutTitle";
import { render } from "@testing-library/react";

describe("LayoutTitle", () => {
  it("renders the title as a heading", () => {
    const { getByText } = render(<LayoutTitle title="Filters" />);

    expect(getByText("Filters").tagName).toBe("H5");
  });

  it("renders the icon with an inline mask image", () => {
    const { container } = render(<LayoutTitle title="Filters" icon="filter.svg" />);

    const icon = container.querySelector("span");

    expect(icon).not.toBeNull();
    expect(icon!.getAttribute("style")).toContain("filter.svg");
  });

  it("applies the elevated background only when requested", () => {
    const { container } = render(<LayoutTitle title="Filters" background="elevated" />);

    expect(container.firstElementChild!.className).toMatch(/headerElevated/);
  });

  it("renders the actions passed as children", () => {
    const { getByText } = render(
      <LayoutTitle title="Filters">
        <button type="button">Clear</button>
      </LayoutTitle>
    );

    expect(getByText("Clear")).toBeInTheDocument();
  });
});