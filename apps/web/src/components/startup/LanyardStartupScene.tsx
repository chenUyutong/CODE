import { useEffect, useRef, type PointerEvent } from "react";

import { createLanyardMotion } from "./lanyardPhysics";
import styles from "./lanyardStartupScene.module.css";

function sample(event: PointerEvent<HTMLButtonElement>) {
  return { x: event.clientX, y: event.clientY, time: event.timeStamp };
}

export function LanyardStartupScene({
  onEnter,
  label,
  appName,
}: {
  readonly onEnter: () => void;
  readonly label: string;
  readonly appName: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const passRef = useRef<HTMLDivElement>(null);
  const claspRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLButtonElement>(null);
  const motion = useRef<ReturnType<typeof createLanyardMotion> | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- connects the canvas and gesture motion to the mounted DOM
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const pass = passRef.current;
    const clasp = claspRef.current;
    const card = cardRef.current;
    if (!stage || !canvas || !pass || !clasp || !card) return;
    const controller = createLanyardMotion({ stage, canvas, pass, clasp, card });
    motion.current = controller;
    return () => {
      motion.current = null;
      controller.dispose();
    };
  }, []);

  return (
    <div ref={stageRef} className={styles.stage}>
      <canvas ref={canvasRef} className={styles.strap} aria-hidden="true" />
      <div ref={passRef} className={styles.pass}>
        <span ref={claspRef} aria-hidden="true" className={styles.clasp} />
        <button
          ref={cardRef}
          type="button"
          tabIndex={-1}
          className={styles.card}
          aria-label={label}
          onPointerDown={(event) => {
            if (
              event.isPrimary &&
              event.button === 0 &&
              motion.current?.grab(event.pointerId, sample(event))
            ) {
              event.currentTarget.setPointerCapture(event.pointerId);
            }
          }}
          onPointerMove={(event) => motion.current?.move(event.pointerId, sample(event))}
          onPointerUp={(event) => {
            if (motion.current?.release(event.pointerId, sample(event))) onEnter();
          }}
          onPointerCancel={(event) => motion.current?.cancel(event.pointerId)}
          onLostPointerCapture={(event) => motion.current?.cancel(event.pointerId)}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            if (event.detail === 0) onEnter();
          }}
        >
          <span aria-hidden="true" className={styles.skin}>
            <span className={styles.slot} />
            <span className={styles.mark} />
            <span className={styles.name}>{appName}</span>
            <span className={styles.track} />
          </span>
          <span aria-hidden="true" className={styles.back}>
            <span className={styles.backMark} />
            <span className={styles.backName}>{appName}</span>
          </span>
        </button>
      </div>
    </div>
  );
}
