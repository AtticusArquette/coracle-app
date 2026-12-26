// The Rive version of the boat, used when public/hud.riv exists (see rive/README.md).
// Loaded on demand, so the Rive runtime costs nothing when there is no .riv file.
import { Rive, RuntimeLoader } from "@rive-app/canvas-lite";
import wasm from "@rive-app/canvas-lite/rive.wasm?url";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { BoatProps } from "./hud";

RuntimeLoader.setWasmUrl(wasm); // our own copy; the default fetches it from a CDN

export default function RiveBoat({ mood, charge, beat, fallback }: BoatProps & { fallback: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rive = useRef<Rive>(undefined);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canvas.current) return;
    const instance = new Rive({
      src: "/hud.riv",
      canvas: canvas.current,
      stateMachines: "Boat",
      autoplay: true,
      autoBind: true, // connects the scene to its Hud view model
      onLoad: () => {
        instance.resizeDrawingSurfaceToCanvas();
        setReady(true);
      },
      onLoadError: () => setFailed(true),
    });
    rive.current = instance;
    return () => instance.cleanup();
  }, []);

  useEffect(() => {
    const charged = rive.current?.viewModelInstance?.number("charge");
    if (ready && charged) charged.value = Math.round(charge * 100);
  }, [charge, ready]);

  useEffect(() => {
    // `beat` goes up by one on each graded card, so the same mood twice still plays twice.
    if (ready && beat > 0 && mood !== "idle") rive.current?.viewModelInstance?.trigger(mood === "happy" ? "hit" : "miss")?.trigger();
  }, [beat, mood, ready]);

  if (failed) return fallback;
  return <canvas ref={canvas} className="boat rive" width={400} height={260} role="img" aria-label="A small round boat" />;
}
