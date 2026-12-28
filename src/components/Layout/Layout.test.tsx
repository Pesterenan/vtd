import Layout from "./Layout";
import { fireEvent, render } from "@testing-library/react";

describe("Layout", () => {
  it("renders header, body and footer slots", () => {
    const { getByText } = render(
      <Layout header="Header" body="Body" footer="Footer" />
    );

    expect(getByText("Header")).toBeInTheDocument();
    expect(getByText("Body")).toBeInTheDocument();
    expect(getByText("Footer")).toBeInTheDocument();
  });

  it("keeps header, body and footer in document order", () => {
    const { container } = render(
      <Layout header="Header" body="Body" footer="Footer" />
    );

    const tags = Array.from(container.firstElementChild!.children).map((child) => child.tagName);
    expect(tags).toEqual(["HEADER", "SECTION", "FOOTER"]);
  });

  it("uses children as the body when the body slot is not provided", () => {
    const { container, getByText } = render(<Layout header="Header">Body</Layout>);

    expect(getByText("Body").closest("section")).not.toBeNull();
    expect(container.querySelectorAll("section")).toHaveLength(1);
  });

  it("omits the sections whose slot is not provided", () => {
    const { container } = render(<Layout header="Header" />);

    expect(container.querySelector("header")).not.toBeNull();
    expect(container.querySelector("section")).toBeNull();
    expect(container.querySelector("footer")).toBeNull();
  });

  it("applies the modal surface only for the modal variant", () => {
    const page = render(<Layout body="Body" />);
    const modal = render(
      <Layout variant="modal" body="Body" />
    );

    const pageClasses = page.container.firstElementChild!.classList.length;
    const modalClasses = modal.container.firstElementChild!.classList.length;

    expect(modalClasses).toBeGreaterThan(pageClasses);
  });

  it("marks the header as scrolled while the body is not at the top", () => {
    const { container, getByText } = render(<Layout header="Header" body="Body" />);

    const header = container.querySelector("header")!;
    const body = getByText("Body").closest("section")!;

    expect(header.getAttribute("data-scrolled")).toBe("false");

    Object.defineProperty(body, "scrollTop", { configurable: true, value: 12 });
    fireEvent.scroll(body);
    expect(header.getAttribute("data-scrolled")).toBe("true");

    Object.defineProperty(body, "scrollTop", { configurable: true, value: 0 });
    fireEvent.scroll(body);
    expect(header.getAttribute("data-scrolled")).toBe("false");
  });
});