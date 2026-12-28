import { cleanup, render } from "@testing-library/react";
import VFEApp from "./VFEApp";
import { VFE_STRINGS } from "./constants";
import type { IVideoMetadata } from "src/types";

vi.mock("./VFEManager", () => ({
  VFEManager: class {
    onFrameLoadingChange?: (loading: boolean) => void;
    onFrameError?: (message: string) => void;
    onSpriteError?: (message: string) => void;
    loadVideo = vi.fn().mockResolvedValue(undefined);
    scrubTo = vi.fn();
    seekFrame = vi.fn();
    destroy = vi.fn();
    setAspectRatio = vi.fn();
    getExtractBoxPosition = vi.fn();
    getExtractBoxSize = vi.fn();
    getScale = vi.fn();
    setPosition = vi.fn();
    setSize = vi.fn();
  },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue(0) }));
vi.mock("@tauri-apps/api/event", () => ({ emit: vi.fn(), listen: vi.fn().mockResolvedValue(() => undefined) }));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: vi.fn(() => ({ close: vi.fn() })) }));

const videoInfo = (): string => document.getElementById("vfe_video-info")?.textContent ?? "";

const metadata = {
  width: 1920,
  height: 1080,
  frameRate: 30,
  totalFrames: 300,
  format: "mp4",
} as unknown as IVideoMetadata;

afterEach(() => {
  cleanup();
  delete (window as unknown as Record<string, unknown>).__videoMetadata;
});

describe("VFEApp video info", () => {
  it("shows the default text while no video is loaded", () => {
    render(<VFEApp />);
    expect(videoInfo()).toBe("Informa\u00E7\u00F5es do v\u00EDdeo");
    expect(videoInfo()).toBe(VFE_STRINGS.videoInfoDefault);
  });

  it("replaces the default text when video metadata arrives", () => {
    (window as unknown as Record<string, unknown>).__videoMetadata = metadata;
    render(<VFEApp />);
    expect(videoInfo()).toBe("1920 x 1080 px | 16:9 | 30 fps | MP4");
    expect(videoInfo()).not.toBe(VFE_STRINGS.videoInfoDefault);
  });
});