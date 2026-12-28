import { EventBus } from "src/utils/eventBus";
import { ExtractBox } from "./extractBox";

const mockRect = (
  canvas: HTMLCanvasElement,
  rect: { left: number; top: number; width: number; height: number },
): void => {
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
    x: rect.left,
    y: rect.top,
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
    toJSON: () => ({}),
  } as DOMRect);
};

const pointerEvent = (
  type: string,
  clientX: number,
  clientY: number,
  offsetX: number,
  offsetY: number,
): MouseEvent => {
  const evt = new MouseEvent(type, { clientX, clientY, bubbles: true });
  Object.defineProperty(evt, "offsetX", { value: offsetX });
  Object.defineProperty(evt, "offsetY", { value: offsetY });
  return evt;
};

describe("ExtractBox pointer scaling", () => {
  let canvas: HTMLCanvasElement;
  let bus: EventBus;

  const createBox = (): ExtractBox => {
    const box = new ExtractBox(canvas, bus);
    box.setPosition(0, 0);
    box.setSize(50, 40);
    return box;
  };

  const centerOf = (box: ExtractBox): { x: number; y: number } =>
    box.handles?.CENTER ?? { x: 0, y: 0 };

  beforeEach(() => {
    canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 300;
    bus = new EventBus();
  });

  it("moves the box by canvas pixels when the canvas is displayed at 2x downscale", () => {
    const box = createBox();
    mockRect(canvas, { left: 10, top: 20, width: 200, height: 150 });
    const center = centerOf(box);

    box.onMouseDown(
      pointerEvent(
        "mousedown",
        10 + center.x / 2,
        20 + center.y / 2,
        center.x / 2,
        center.y / 2,
      ),
    );
    expect(box.selectedHandle).toBe("CENTER");

    window.dispatchEvent(
      new MouseEvent("mousemove", {
        clientX: 10 + center.x / 2 + 10,
        clientY: 20 + center.y / 2 + 10,
      }),
    );
    window.dispatchEvent(new MouseEvent("mouseup"));

    expect(box.getPosition()).toEqual({ x: 20, y: 20 });
  });

  it("keeps the 1:1 mapping when the canvas is displayed unscaled", () => {
    const box = createBox();
    mockRect(canvas, { left: 0, top: 0, width: 400, height: 300 });
    const center = centerOf(box);

    box.onMouseDown(
      pointerEvent("mousedown", center.x, center.y, center.x, center.y),
    );

    window.dispatchEvent(
      new MouseEvent("mousemove", { clientX: center.x + 10, clientY: center.y + 10 }),
    );
    window.dispatchEvent(new MouseEvent("mouseup"));

    expect(box.getPosition()).toEqual({ x: 10, y: 10 });
  });

  it("hit-tests handles in canvas pixels while the canvas is downscaled", () => {
    const box = createBox();
    mockRect(canvas, { left: 0, top: 0, width: 200, height: 150 });
    const center = centerOf(box);

    box.hoverHandle(pointerEvent("mousemove", 0, 0, center.x / 2, center.y / 2));
    expect(box.hoveredHandle).toBe("CENTER");

    box.hoverHandle(pointerEvent("mousemove", 0, 0, center.x, center.y));
    expect(box.hoveredHandle).not.toBe("CENTER");
  });

  it("falls back to a 1:1 factor when the canvas has no layout box", () => {
    const box = createBox();
    mockRect(canvas, { left: 0, top: 0, width: 0, height: 0 });
    const center = centerOf(box);

    box.hoverHandle(pointerEvent("mousemove", 0, 0, center.x, center.y));
    expect(box.hoveredHandle).toBe("CENTER");
  });
});