import { useEffect, useRef } from "react";

import { observeResize } from "~/lib/observeResize";
import { cn } from "~/lib/utils";

import styles from "./particleStartupScene.module.css";

const TAU = Math.PI * 2;
const PALETTE = ["#89b9d2", "#aad6eb", "#cce9f5", "#e2efde", "#c7ec9d"];

interface Dot {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
}

interface DotGroup {
  readonly fill: string;
  readonly dots: Dot[];
}

function rasterize(
  mask: CanvasRenderingContext2D,
  wordmark: string,
  fontFamily: string,
  width: number,
  height: number,
) {
  const fieldHeight = height - Math.min(146, height * 0.52);
  const groups: DotGroup[] = PALETTE.map((fill) => ({ fill, dots: [] }));
  mask.font = `850 100px ${fontFamily}`;
  const metrics = mask.measureText(wordmark);
  const inkWidth = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
  const inkHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  if (!inkWidth || !inkHeight || width < 1 || height < 1) return { groups, reach: 0 };

  const scale = Math.min((width * 0.86) / inkWidth, (fieldHeight * 0.59) / inkHeight);
  const textWidth = inkWidth * scale;
  const textHeight = inkHeight * scale;
  const rasterScale = Math.min(1, 1400 / Math.max(textWidth, textHeight));
  const rasterWidth = Math.max(1, Math.ceil(textWidth * rasterScale));
  const rasterHeight = Math.max(1, Math.ceil(textHeight * rasterScale));
  mask.canvas.width = rasterWidth;
  mask.canvas.height = rasterHeight;
  mask.font = `850 ${100 * scale * rasterScale}px ${fontFamily}`;
  const fitted = mask.measureText(wordmark);
  mask.fillText(wordmark, fitted.actualBoundingBoxLeft, fitted.actualBoundingBoxAscent);

  const { data } = mask.getImageData(0, 0, rasterWidth, rasterHeight);
  const alpha = (x: number, y: number) => {
    const column = Math.floor(x * rasterScale);
    const row = Math.floor(y * rasterScale);
    if (column < 0 || column >= rasterWidth || row < 0 || row >= rasterHeight) return 0;
    return data[(row * rasterWidth + column) * 4 + 3] ?? 0;
  };
  const originX = (width - textWidth) / 2;
  const originY = fieldHeight * 0.53 - textHeight / 2;
  const pitch = Math.max(3.1, textWidth / 143);
  const sampleOffset = pitch * 0.29;
  const reach = Math.min(148, Math.max(48, textWidth * 0.13));

  for (let y = pitch / 2, row = 0; y < textHeight; y += pitch, row += 1) {
    for (let x = pitch / 2, column = 0; x < textWidth; x += pitch, column += 1) {
      const coverage =
        (alpha(x, y) * 2 +
          alpha(x - sampleOffset, y) +
          alpha(x + sampleOffset, y) +
          alpha(x, y - sampleOffset) +
          alpha(x, y + sampleOffset)) /
        (255 * 6);
      if (coverage < 0.27) continue;

      const horizontal = x / textWidth;
      const variation = ((column * 73 + row * 31) % 17) / 17;
      const tone = horizontal * 0.73 + (1 - y / textHeight) * 0.24 + variation * 0.14;
      const color = horizontal > 0.68 && variation > 0.91 ? 4 : Math.min(3, Math.floor(tone * 4));
      groups[color]!.dots.push({
        x: originX + x,
        y: originY + y,
        radius: pitch * (0.22 + coverage * 0.22),
        offsetX: 0,
        offsetY: 0,
        velocityX: 0,
        velocityY: 0,
      });
    }
  }

  return { groups, reach };
}

function attachScene(canvas: HTMLCanvasElement, wordmark: string) {
  const canvasContext = canvas.getContext("2d");
  const maskContext = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  if (!canvasContext || !maskContext) return;
  const context = canvasContext;
  const mask = maskContext;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fontFamily = getComputedStyle(canvas).fontFamily;
  let disposed = false;
  let bounds = canvas.getBoundingClientRect();
  let groups: DotGroup[] = [];
  let reach = 0;
  let pointer: { x: number; y: number } | null = null;
  let spin = 0.56;
  let frame: number | undefined;
  let lastFrame: number | undefined;

  function draw(elapsed: number) {
    const pointerX = pointer ? pointer.x - bounds.left : Number.POSITIVE_INFINITY;
    const pointerY = pointer ? pointer.y - bounds.top : Number.POSITIVE_INFINITY;
    const reachSquared = reach * reach;
    let moving = false;
    context.clearRect(0, 0, bounds.width, bounds.height);

    for (const { fill, dots } of groups) {
      context.fillStyle = fill;
      context.beginPath();
      for (const dot of dots) {
        const dx = dot.x - pointerX;
        const dy = dot.y - pointerY;
        const distanceSquared = dx * dx + dy * dy;
        let targetX = 0;
        let targetY = 0;
        let strength = 0;

        if (distanceSquared < reachSquared) {
          const distance = Math.sqrt(distanceSquared);
          const falloff = (1 - distance / reach) ** 2;
          const unitX = distance < 0.01 ? 0 : dx / distance;
          const unitY = distance < 0.01 ? -1 : dy / distance;
          const repel = reach * 0.75 * falloff;
          const swirl = reach * 0.4 * falloff * spin;
          targetX = unitX * repel - unitY * swirl;
          targetY = unitY * repel + unitX * swirl;
          strength = falloff;
        }

        dot.velocityX += ((targetX - dot.offsetX) * 170 - dot.velocityX * 17) * elapsed;
        dot.velocityY += ((targetY - dot.offsetY) * 170 - dot.velocityY * 17) * elapsed;
        dot.offsetX += dot.velocityX * elapsed;
        dot.offsetY += dot.velocityY * elapsed;
        if (
          Math.abs(targetX - dot.offsetX) + Math.abs(targetY - dot.offsetY) > 0.3 ||
          Math.abs(dot.velocityX) + Math.abs(dot.velocityY) > 2
        ) {
          moving = true;
        } else {
          dot.offsetX = targetX;
          dot.offsetY = targetY;
          dot.velocityX = dot.velocityY = 0;
        }

        const x = dot.x + dot.offsetX;
        const y = dot.y + dot.offsetY;
        const radius = dot.radius * (1 - strength * 0.32);
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, TAU);
      }
      context.fill();
    }

    return moving;
  }

  function animate(now: number) {
    const elapsed = lastFrame === undefined ? 1 / 60 : Math.min((now - lastFrame) / 1000, 1 / 30);
    lastFrame = now;
    if (draw(elapsed)) {
      frame = window.requestAnimationFrame(animate);
    } else {
      frame = lastFrame = undefined;
    }
  }

  function wake() {
    if (frame === undefined && !motion.matches && !document.hidden) {
      frame = window.requestAnimationFrame(animate);
    }
  }

  function resize() {
    bounds = canvas.getBoundingClientRect();
    const { width, height } = bounds;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      1.75,
      Math.sqrt(4_000_000 / Math.max(1, width * height)),
    );
    canvas.width = Math.max(1, Math.floor(width * ratio));
    canvas.height = Math.max(1, Math.floor(height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    ({ groups, reach } = rasterize(mask, wordmark, fontFamily, width, height));
    draw(0);
    if (pointer) wake();
  }

  function movePointer(event: PointerEvent) {
    if (motion.matches) return;
    const { clientX: x, clientY: y } = event;
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      releasePointer();
      return;
    }
    if (pointer) {
      const sweep = x - pointer.x - (y - pointer.y) * 0.6;
      if (Math.abs(sweep) > 0.75) spin += (Math.tanh(sweep / 4) - spin) * 0.32;
    }
    pointer = { x, y };
    wake();
  }

  function releasePointer() {
    if (!pointer) return;
    pointer = null;
    wake();
  }

  function cancelFrame() {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = lastFrame = undefined;
  }

  function resetMotion() {
    cancelFrame();
    pointer = null;
    for (const { dots } of groups) {
      for (const dot of dots) {
        dot.offsetX = dot.offsetY = dot.velocityX = dot.velocityY = 0;
      }
    }
    draw(0);
  }

  function visibilityChanged() {
    if (document.hidden) {
      cancelFrame();
      pointer = null;
    } else {
      wake();
    }
  }

  const stopObserving = observeResize(canvas, resize);
  void document.fonts.load(`850 100px ${fontFamily}`, wordmark).then(
    () => {
      if (!disposed) resize();
    },
    () => undefined,
  );
  document.addEventListener("visibilitychange", visibilityChanged);
  document.documentElement.addEventListener("pointerleave", releasePointer);
  window.addEventListener("blur", releasePointer);
  window.addEventListener("pointermove", movePointer, { passive: true });
  window.addEventListener("pointerdown", movePointer, { passive: true });
  window.addEventListener("pointerup", releasePointer);
  window.addEventListener("pointercancel", releasePointer);
  window.addEventListener("resize", resize);
  motion.addEventListener("change", resetMotion);
  resize();

  return () => {
    disposed = true;
    cancelFrame();
    stopObserving();
    document.removeEventListener("visibilitychange", visibilityChanged);
    document.documentElement.removeEventListener("pointerleave", releasePointer);
    window.removeEventListener("blur", releasePointer);
    window.removeEventListener("pointermove", movePointer);
    window.removeEventListener("pointerdown", movePointer);
    window.removeEventListener("pointerup", releasePointer);
    window.removeEventListener("pointercancel", releasePointer);
    window.removeEventListener("resize", resize);
    motion.removeEventListener("change", resetMotion);
  };
}

export function ParticleStartupScene({ wordmark }: { readonly wordmark: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The canvas animation and its listeners exist only while the scene is mounted.
  useEffect(() => {
    if (canvasRef.current) return attachScene(canvasRef.current, wordmark);
  }, [wordmark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", styles.backdrop)}
    />
  );
}
