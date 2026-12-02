import { useEffect, useRef } from "react";

import { observeResize } from "~/lib/observeResize";

import styles from "./blendCursorStartupScene.module.css";

function followPointer(scene: HTMLDivElement) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const style = getComputedStyle(scene);
  const anchorX = Number.parseFloat(style.getPropertyValue("--lens-home-x")) / 100;
  const anchorY = Number.parseFloat(style.getPropertyValue("--artwork-y")) / 100;
  let bounds = scene.getBoundingClientRect();
  let pointer: { x: number; y: number } | null = null;
  let offsetX = 0;
  let offsetY = 0;
  let velocityX = 0;
  let velocityY = 0;
  let frame: number | undefined;
  let lastFrame: number | undefined;

  function paint() {
    scene.style.setProperty("--lens-offset-x", `${offsetX}px`);
    scene.style.setProperty("--lens-offset-y", `${offsetY}px`);
  }

  function animate(now: number) {
    const targetX = pointer ? pointer.x - bounds.left - bounds.width * anchorX : 0;
    const targetY = pointer ? pointer.y - bounds.top - bounds.height * anchorY : 0;
    const dt = lastFrame === undefined ? 1 / 60 : Math.min((now - lastFrame) / 1000, 1 / 30);
    lastFrame = now;
    velocityX += ((targetX - offsetX) * 200 - velocityX * 24) * dt;
    velocityY += ((targetY - offsetY) * 200 - velocityY * 24) * dt;
    offsetX += velocityX * dt;
    offsetY += velocityY * dt;

    if (
      Math.hypot(targetX - offsetX, targetY - offsetY) < 0.5 &&
      Math.hypot(velocityX, velocityY) < 5
    ) {
      offsetX = targetX;
      offsetY = targetY;
      velocityX = velocityY = 0;
      frame = lastFrame = undefined;
    } else {
      frame = window.requestAnimationFrame(animate);
    }
    paint();
  }

  function wake() {
    if (frame === undefined && !motion.matches && !document.hidden) {
      frame = window.requestAnimationFrame(animate);
    }
  }

  function move(event: PointerEvent) {
    if (event.pointerType === "touch" || motion.matches) return;
    const { clientX: x, clientY: y } = event;
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      recenter();
      return;
    }
    pointer = { x, y };
    wake();
  }

  function recenter() {
    if (!pointer) return;
    pointer = null;
    wake();
  }

  function pause() {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = lastFrame = undefined;
  }

  function stop() {
    pause();
    pointer = null;
    offsetX = offsetY = velocityX = velocityY = 0;
    paint();
  }

  function visibilityChanged() {
    if (document.hidden) pause();
    else wake();
  }

  const stopObserving = observeResize(scene, () => {
    bounds = scene.getBoundingClientRect();
    if (pointer) wake();
  });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("blur", recenter);
  document.documentElement.addEventListener("pointerleave", recenter);
  document.addEventListener("visibilitychange", visibilityChanged);
  motion.addEventListener("change", stop);

  return () => {
    stop();
    stopObserving();
    window.removeEventListener("pointermove", move);
    window.removeEventListener("blur", recenter);
    document.documentElement.removeEventListener("pointerleave", recenter);
    document.removeEventListener("visibilitychange", visibilityChanged);
    motion.removeEventListener("change", stop);
  };
}

export function BlendCursorStartupScene({ wordmark }: { readonly wordmark: string }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- The lens springs toward window pointer events until this scene unmounts.
  useEffect(() => {
    if (sceneRef.current) return followPointer(sceneRef.current);
  }, []);

  return (
    <div ref={sceneRef} className={styles.scene} aria-hidden="true">
      <div className={styles.registrations} />
      <div className={styles.wordmark}>{wordmark}</div>
      <div className={styles.lens} />
      <div className={styles.lensOutline} />
    </div>
  );
}
