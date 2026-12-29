import { useEffect, useRef } from "react";
import type { MapPoint } from "@/lib/archive";
import Atlas from "./Atlas";
import styles from "./Atlas.module.css";

const width = 1000;
const height = 760;
const fit = { x: width / 2, y: height / 2, zoom: 1 };
type View = typeof fit;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

function bounded({ x, y, zoom }: View) {
  const dx = width / (2 * zoom);
  const dy = height / (2 * zoom);
  return { x: clamp(x, dx, width - dx), y: clamp(y, dy, height - dy), zoom };
}

export default function AtlasViewer({ route, close }: { route: MapPoint[]; close: () => void }) {
  const viewer = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const plan = useRef<SVGSVGElement>(null);
  const percent = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    const root = viewer.current!;
    const area = sheet.current!;
    const svg = plan.current!;
    const readout = percent.current!;
    const player = route.at(-1) ?? fit;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointers = new Map<number, MapPoint>();
    let current = fit;
    let target = fit;
    let frame = 0;
    let previous = 0;
    let opened = false;

    // Change only the SVG camera. The folds and footprint animations stay mounted.
    function draw(view: View) {
      current = view;
      const w = width / view.zoom;
      const h = height / view.zoom;
      svg.setAttribute("viewBox", [view.x - w / 2, view.y - h / 2, w, h].join(" "));
      const percentText = Math.round(view.zoom * 100) + "%";
      if (readout.value !== percentText) readout.value = percentText;
      area.dataset.zoomed = String(view.zoom > 1);
    }
    function tick(now: number) {
      const t = 1 - Math.exp(-Math.max(1, now - previous) / 58);
      previous = now;
      if (
        Math.max(
          Math.abs(target.x - current.x),
          Math.abs(target.y - current.y),
          100 * Math.abs(target.zoom - current.zoom),
        ) < 0.1
      ) {
        draw(target);
        frame = 0;
        return;
      }
      // Interpolate the visible span to keep the point under the cursor stationary.
      draw({
        x: current.x + (target.x - current.x) * t,
        y: current.y + (target.y - current.y) * t,
        zoom: 1 / ((1 - t) / current.zoom + t / target.zoom),
      });
      frame = requestAnimationFrame(tick);
    }
    function move(view: View, instant = false) {
      if (!opened) {
        area.getAnimations({ subtree: true }).forEach((a) => a.finish());
        opened = true;
      }
      target = bounded(view);
      if (instant || reduced.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        draw(target);
      } else if (!frame) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    // Pointer coordinates are offsets from the centre of the fitted sheet.
    function offset(e: MouseEvent) {
      const r = area.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width - 0.5) * width,
        y: ((e.clientY - r.top) / r.height - 0.5) * height,
      };
    }
    function zoomBy(factor: number, anchor = { x: 0, y: 0 }) {
      const zoom = clamp(target.zoom * factor, 1, 6);
      const delta = 1 / current.zoom - 1 / zoom;
      move({ x: current.x + anchor.x * delta, y: current.y + anchor.y * delta, zoom });
    }
    function wheel(e: WheelEvent) {
      if (!e.deltaY || (!e.ctrlKey && current.zoom === 1 && target.zoom === 1 && e.deltaY > 0))
        return;
      e.preventDefault();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      zoomBy(Math.exp(-clamp(pixels * (e.ctrlKey ? 0.01 : 0.0028), -0.55, 0.55)), offset(e));
    }
    function gesture() {
      const [a, b] = pointers.values();
      if (!b) return { ...a, distance: 0 };
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || pointers.size >= 2) return;
      area.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, offset(e));
    }
    function drag(e: PointerEvent) {
      if (!pointers.has(e.pointerId)) return;
      const from = gesture();
      pointers.set(e.pointerId, offset(e));
      const to = gesture();
      if (!from.distance && current.zoom === 1) return;
      const zoom = from.distance
        ? clamp((current.zoom * to.distance) / from.distance, 1, 6)
        : current.zoom;
      move(
        {
          x: current.x + from.x / current.zoom - to.x / zoom,
          y: current.y + from.y / current.zoom - to.y / zoom,
          zoom,
        },
        true,
      );
    }
    function up(e: PointerEvent) {
      pointers.delete(e.pointerId);
    }
    function doubleClick(e: MouseEvent) {
      zoomBy(e.shiftKey ? 0.5 : 2, offset(e));
    }
    function action(name: string) {
      switch (name) {
        case "in":
          zoomBy(1.5);
          break;
        case "out":
          zoomBy(1 / 1.5);
          break;
        case "fit":
          move(fit);
          break;
        case "player":
          move({ ...player, zoom: Math.max(2, target.zoom) });
          break;
        case "index":
          move({ x: 872, y: 282, zoom: 2 });
          break;
      }
    }
    function click(e: MouseEvent) {
      const name = (e.target as HTMLElement).closest("button")?.dataset.action;
      if (name) action(name);
    }
    function keys(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = 90 / target.zoom;
      switch (e.key) {
        case "+":
        case "=":
          action("in");
          break;
        case "-":
          action("out");
          break;
        case "0":
          action("fit");
          break;
        case "ArrowUp":
          move({ ...target, y: target.y - step });
          break;
        case "ArrowDown":
          move({ ...target, y: target.y + step });
          break;
        case "ArrowLeft":
          move({ ...target, x: target.x - step });
          break;
        case "ArrowRight":
          move({ ...target, x: target.x + step });
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    area.addEventListener("wheel", wheel, { ...options, passive: false });
    area.addEventListener("pointerdown", down, options);
    area.addEventListener("pointermove", drag, options);
    area.addEventListener("lostpointercapture", up, options);
    area.addEventListener("dblclick", doubleClick, options);
    root.addEventListener("click", click, options);
    root.addEventListener("keydown", keys, options);
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, [route]);

  return (
    <div ref={viewer} className={styles.viewer}>
      <div className={styles.toolbar}>
        <h1 id="archive-heading">Chamber Atlas</h1>
        <div className={styles.tools}>
          <button data-action="out" aria-label="Zoom out">
            −
          </button>
          <output ref={percent} aria-live="off" aria-label="Map zoom">
            100%
          </output>
          <button data-action="in" aria-label="Zoom in">
            +
          </button>
          <button data-action="fit">Fit map</button>
          <button data-action="player">Locate me</button>
          <button data-action="index">Index</button>
        </div>
        <button onClick={close}>Close ×</button>
      </div>
      <div
        className={styles.viewport}
        ref={sheet}
        tabIndex={0}
        role="region"
        aria-label="Map. Scroll or pinch to zoom, drag or use arrow keys to pan. Plus and minus zoom, zero resets."
      >
        <Atlas route={route} plan={plan} />
      </div>
    </div>
  );
}
