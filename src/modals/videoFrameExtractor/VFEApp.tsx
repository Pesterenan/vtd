import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEventBus } from "src/hooks/useEventBus";
import { EventBusProvider } from "src/contexts/EventBusContext";
import AlertsProvider from "src/components/alerts/AlertsProvider";
import { EventBus } from "src/utils/eventBus";
import SliderControl from "src/components/SliderControl/SliderControl";
import SelectInput from "src/components/SelectInput/SelectInput";
import { clamp } from "src/utils/easing";
import formatFrameIntoTime from "src/utils/formatFrameIntoTime";
import { VFEManager } from "./VFEManager";
import type { IVideoMetadata } from "src/types";
import "./VFEModule.css";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { VFE_SEEK_BUTTONS, VFE_STRINGS } from "./constants";

const VFEContent = ({ eventBus: parentEventBus }: { eventBus: EventBus }) => {
  const { on } = useEventBus();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const managerRef = useRef<VFEManager | null>(null);

  const frameRateRef = useRef(30);
  const totalFramesRef = useRef(100);
  const frameRef = useRef(0);

  const [frame, setFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(100);
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [quality, setQuality] = useState(100);

  const [videoInfo, setVideoInfo] = useState<string>(VFE_STRINGS.videoInfoDefault);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [posX, setPosX] = useState(0);
  const [posY, setPosY] = useState(0);
  const [boxW, setBoxW] = useState(100);
  const [boxH, setBoxH] = useState(100);
  const [maxX, setMaxX] = useState(10000);
  const [maxY, setMaxY] = useState(10000);
  const [maxW, setMaxW] = useState(10000);
  const [maxH, setMaxH] = useState(10000);
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [spriteProgress, setSpriteProgress] = useState(-1);
  const [isFrameLoading, setIsFrameLoading] = useState(false);

  const applyFrame = useCallback((next: number) => {
    const manager = managerRef.current;
    if (!manager) return;
    frameRef.current = next;
    setFrame(next);
    const total = totalFramesRef.current;
    const ratio = total > 1 ? next / (total - 1) : 0;
    manager.scrubTo(ratio);
    manager.seekFrame(Math.round(next));
  }, []);

  const seekTo = useCallback((seekValue: string) => {
    const maxValue = totalFramesRef.current - 1;
    let currentValue = frameRef.current;

    if (seekValue === "start") {
      currentValue = 0;
    } else if (seekValue === "end") {
      currentValue = maxValue;
    } else {
      const isTime = seekValue.endsWith("s");
      const delta = isTime
        ? Number(seekValue.slice(0, -1)) * frameRateRef.current
        : Number(seekValue);
      currentValue += delta;
    }

    applyFrame(clamp(currentValue, 0, maxValue));
  }, [applyFrame]);

  const handleSliderChange = useCallback((value: number) => {
    applyFrame(clamp(value, 0, totalFramesRef.current - 1));
  }, [applyFrame]);

  const handleKeyDown = useCallback((evt: KeyboardEvent) => {
    if (!managerRef.current) return;

    const { code, shiftKey, ctrlKey } = evt;
    const minValue = 0;
    const maxValue = totalFramesRef.current - 1;
    let currentValue = frameRef.current;

    let handled = false;

    if (code === "Space" || code === "ArrowLeft" || code === "ArrowRight") {
      const step = code === "ArrowLeft" ? -1 : 1;
      currentValue += shiftKey ? step * frameRateRef.current : step;
      handled = true;
    } else if (code === "KeyE") {
      if (ctrlKey && shiftKey) {
        currentValue = minValue;
      } else if (ctrlKey) {
        currentValue -= 5 * frameRateRef.current;
      } else if (shiftKey) {
        currentValue -= frameRateRef.current;
      } else {
        currentValue -= 1;
      }
      handled = true;
    } else if (code === "KeyR") {
      if (ctrlKey && shiftKey) {
        currentValue = maxValue;
      } else if (ctrlKey) {
        currentValue += 5 * frameRateRef.current;
      } else if (shiftKey) {
        currentValue += frameRateRef.current;
      } else {
        currentValue += 1;
      }
      handled = true;
    }

    if (!handled) return;

    evt.preventDefault();
    applyFrame(clamp(currentValue, minValue, maxValue));
  }, [applyFrame]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const handleSwap = useCallback(() => {
    managerRef.current?.swapSize();
    if (aspectRatio && aspectRatio !== "custom") {
      setAspectRatio("custom");
    }
  }, [aspectRatio]);

  const handleReset = useCallback(() => {
    managerRef.current?.reset(aspectRatio ?? null);
  }, [aspectRatio]);

  const handleRetry = useCallback(() => {
    setErrorMsg(null);
    managerRef.current?.seekFrame(frameRef.current);
  }, []);

  const handlePosXChange = useCallback((value: number) => {
    setPosX(value);
    const manager = managerRef.current;
    const position = manager?.getExtractBoxPosition();
    const scale = manager?.getScale();
    if (manager && position && scale) manager.setPosition(Math.round(value / scale.x), position.y);
  }, []);

  const handlePosYChange = useCallback((value: number) => {
    setPosY(value);
    const manager = managerRef.current;
    const position = manager?.getExtractBoxPosition();
    const scale = manager?.getScale();
    if (manager && position && scale) manager.setPosition(position.x, Math.round(value / scale.y));
  }, []);

  const handleBoxWChange = useCallback((value: number) => {
    setBoxW(value);
    const manager = managerRef.current;
    const size = manager?.getExtractBoxSize();
    const scale = manager?.getScale();
    if (manager && size && scale) manager.setSize(Math.round(value / scale.x), size.height);
  }, []);

  const handleBoxHChange = useCallback((value: number) => {
    setBoxH(value);
    const manager = managerRef.current;
    const size = manager?.getExtractBoxSize();
    const scale = manager?.getScale();
    if (manager && size && scale) manager.setSize(size.width, Math.round(value / scale.y));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const manager = new VFEManager(canvas, parentEventBus);
    manager.onFrameLoadingChange = setIsFrameLoading;
    manager.onFrameError = setErrorMsg;
    manager.onSpriteError = setErrorMsg;
    managerRef.current = manager;

    const applyMetadata = (md: IVideoMetadata) => {
      totalFramesRef.current = md.totalFrames ?? 100;
      frameRateRef.current = md.frameRate;
      const { width, height } = md;
      const format = md.format || "";
      const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
      const g = gcd(width, height);
      setVideoInfo(
        `${width} x ${height} px | ${width / g}:${height / g} | ${md.frameRate} fps${format ? ` | ${format.toUpperCase()}` : ""}`
      );

      if (md.totalFrames) {
        totalFramesRef.current = md.totalFrames;
        setTotalFrames(md.totalFrames);
      }
      frameRef.current = 0;
      setFrame(0);
      setIsFrameLoading(true);
      setSpriteProgress(0);
      manager.loadVideo(md).then(() => {
        setMaxX(width);
        setMaxY(height);
        setMaxW(width);
        setMaxH(height);
      });
    };

    const metadata = (window as unknown as Record<string, unknown>).__videoMetadata as IVideoMetadata | undefined;
    if (metadata) applyMetadata(metadata);

    let progressInterval: ReturnType<typeof setInterval> | undefined;
    const stopProgressPolling = () => {
      if (progressInterval !== undefined) {
        clearInterval(progressInterval);
        progressInterval = undefined;
      }
    };
    progressInterval = setInterval(async () => {
      try {
        const p = await invoke<number>("get_sprite_progress");
        setSpriteProgress(p);
        if (p >= 1) stopProgressPolling();
      } catch { void 0; }
    }, 200);

    const unlistenMetaPromise = listen<IVideoMetadata>("vfe:video-metadata", (event) => {
      applyMetadata(event.payload);
    });

    return () => {
      stopProgressPolling();
      manager.destroy();
      managerRef.current = null;
      setSpriteProgress(-1);
      setIsFrameLoading(false);
      unlistenMetaPromise.then((unlisten) => unlisten());
    };
  }, [parentEventBus]);



  useEffect(() => {
    const unsub1 = on("vfe:extractbox:update", (payload) => {
      if (!managerRef.current) return;
      const s = managerRef.current.getScale();
      setPosX(Math.round(payload.position.x * s.x));
      setPosY(Math.round(payload.position.y * s.y));
      setBoxW(Math.round(payload.size.width * s.x));
      setBoxH(Math.round(payload.size.height * s.y));
    });
    return unsub1;
  }, [on]);

  return (
    <div id="vfe_main-container">
      <div id="vfe_properties-bar">
        <div id="vfe_format-controls" className="container bd-r g-05">
          <h5>{VFE_STRINGS.titleFormatExtraction}</h5>
          <div className="container ai-c g-05">
            <SelectInput id="vfe_format" label={VFE_STRINGS.labelFormat} options={[
              { label: "PNG", value: "image/png" },
              { label: "JPEG", value: "image/jpeg" },
            ]} value={format} onChange={(v) => { const f = v as "image/png" | "image/jpeg"; setFormat(f); managerRef.current?.setFormat(f); }} />
            <SliderControl id="vfe_quality" label={VFE_STRINGS.labelQuality} min={0} max={100} step={1} value={quality} onChange={(v) => { setQuality(v); managerRef.current?.setQuality(v / 100); }} />
            <button id="vfe_btn-extract" className="btn-common-wide" onClick={() => { void emit("vfe:extract-frame"); }}>{VFE_STRINGS.buttonExtract}</button>
            <button id="vfe_btn-copy" className="btn-common-wide" onClick={() => { void emit("vfe:copy-frame"); }}>{VFE_STRINGS.buttonCopy}</button>
          </div>
        </div>
        <div id="vfe_box-controls" className="container g-05">
          <h5>{VFE_STRINGS.titleExtractBox}</h5>
          <div className="container ai-c g-05">
            <SelectInput id="vfe_aspect-ratio" label={VFE_STRINGS.labelAspectRatio} options={[
              { label: "Personalizado", value: "custom" },
              { label: "1:1 (Quadrado)", value: "1:1" },
              { label: "4:3 (Tradicional)", value: "4:3" },
              { label: "5:7 (Retrato)", value: "5:7" },
              { label: "16:9 (Widescreen)", value: "16:9" },
              { label: "9:16 (Vertical)", value: "9:16" },
              { label: "21:9 (Cinemascópio)", value: "21:9" },
            ]} value={aspectRatio} onChange={(v) => { setAspectRatio(v); managerRef.current?.setAspectRatio(v); }} />
            <div className="container g-05">
              <button id="vfe_btn-swap" className="btn-common" title={VFE_STRINGS.titleSwapBox} onClick={handleSwap}>&#x21C4;</button>
              <button id="vfe_btn-reset" className="btn-common" title={VFE_STRINGS.titleResetBox} onClick={handleReset}>&#x27F2;</button>
            </div>
          </div>
          <div className="container jc-sb g-05">
          <div className="container ai-c g-05">
            <SliderControl id="vfe_x-pos" label="X" min={0} max={maxX} step={1} value={posX} onChange={handlePosXChange} includeSlider={false} />
            <SliderControl id="vfe_y-pos" label="Y" min={0} max={maxY} step={1} value={posY} onChange={handlePosYChange} includeSlider={false} />
            <SliderControl id="vfe_width" label="W" min={10} max={maxW} step={1} value={boxW} onChange={handleBoxWChange} includeSlider={false} />
            <SliderControl id="vfe_height" label="H" min={10} max={maxH} step={1} value={boxH} onChange={handleBoxHChange} includeSlider={false} />
          </div>
          </div>
        </div>
      </div>
      <div id="vfe_canvas-wrapper">
        <canvas ref={canvasRef} id="video-canvas" height="320" width="800" />
        {isFrameLoading && (
          <div id="vfe_loading-overlay">
            <div className="vfe_spinner" />
          </div>
        )}
        {errorMsg && (
          <div id="vfe_error-banner" role="alert">
            <span>{errorMsg}</span>
            <button id="vfe_btn-retry" className="btn-common" onClick={handleRetry}>
              {VFE_STRINGS.buttonRetry}
            </button>
          </div>
        )}
      </div>
      <div id="sld_video-controls" className="container ai-c jc-sb">
        <div id="vfe_seek-group" className="container">
          <div id="vfe_video-info" className="container ai-c">{videoInfo}</div>
          <div id="vfe_seek-buttons" className="container pad-05" style={{ width: "fit-content", minWidth: "calc(8 * 2.2rem)" }}>
            {VFE_SEEK_BUTTONS.map((btn: { seek: string, title: string, label: string }) => (
              <button key={btn.seek} className="btn-common" data-seek={btn.seek} title={btn.title} onClick={() => seekTo(btn.seek)}>
                {btn.label}
              </button>
            ))}
          </div>
        </div>
        <div className="container pad-05" style={{ width: "100%" }}>
          <div id="vfe_slider-wrapper">
            <SliderControl id="sld_video-duration" label="" min={0} max={Math.max(totalFrames - 1, 0)} step={1} value={frame} onChange={handleSliderChange} includeSlider hideInput />
            {spriteProgress >= 0 && spriteProgress < 1 && (
              <div id="vfe_sprite-progress-bar">
                <div
                  id="vfe_sprite-progress-fill"
                  style={{ width: `${spriteProgress * 100}%` }}
                />
              </div>
            )}
          </div>
        </div>
        <div className="container pad-05" style={{ width: "fit-content" }}>
          <div id="vfe_video-duration-indicator" title={`frame ${frame}`}>{formatFrameIntoTime(frame, frameRateRef.current)}</div>
        </div>
        <div id="vfe_footer-buttons" className="container ai-c g-05">
          <button id="vfe_btn-close" className="btn-common-wide" onClick={() => { void getCurrentWindow().close(); }}>{VFE_STRINGS.buttonClose}</button>
          <button id="vfe_btn-shortcuts" className="btn-common" title={VFE_STRINGS.shortcutsHint}>?</button>
        </div>
      </div>
      </div>
  );
};

const VFEApp = () => {
  const eventBus = useMemo(() => new EventBus(), []);

  return (
    <EventBusProvider eventBus={eventBus}>
      <AlertsProvider>
        <VFEContent eventBus={eventBus} />
      </AlertsProvider>
    </EventBusProvider>
  );
};

export default VFEApp;
