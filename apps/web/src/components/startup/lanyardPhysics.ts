import { observeResize } from "../../lib/observeResize";

const HOLD_TIME_MS = 270;
const HOLD_SLOP = 12;
const ENTER_PULL_DISTANCE = 82;
const MAX_SPEED = 1_750;
const PERSPECTIVE = 740;

interface PointerSample {
  readonly x: number;
  readonly y: number;
  readonly time: number;
}

interface Axis {
  value: number;
  speed: number;
}

interface Grip {
  readonly pointerId: number;
  readonly origin: PointerSample;
  readonly cardX: number;
  readonly cardY: number;
  timer: number;
  armed: boolean;
  sample: PointerSample;
}

interface Geometry {
  readonly width: number;
  readonly height: number;
  readonly restY: number;
  readonly claspY: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly limitX: number;
  readonly minY: number;
  readonly maxY: number;
}

interface LanyardElements {
  readonly stage: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly pass: HTMLDivElement;
  readonly clasp: HTMLSpanElement;
  readonly card: HTMLButtonElement;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function spring(axis: Axis, target: number, stiffness: number, damping: number, dt: number) {
  axis.speed += ((target - axis.value) * stiffness - axis.speed * damping) * dt;
  axis.value += axis.speed * dt;
}

function keepWithin(axis: Axis, min: number, max: number) {
  const limited = clamp(axis.value, min, max);
  if (limited !== axis.value) axis.speed *= -0.24;
  axis.value = limited;
}

function moving(axis: Axis, target = 0) {
  return Math.abs(axis.value - target) > 0.24 || Math.abs(axis.speed) > 3;
}

function canEnter(dx: number, dy: number) {
  return dy >= ENTER_PULL_DISTANCE && dy >= Math.abs(dx) * 1.1;
}

function weavePattern(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
  const weave = canvas.ownerDocument.createElement("canvas");
  weave.width = 6;
  weave.height = 6;
  const ink = weave.getContext("2d");
  if (!ink) return null;
  ink.fillStyle = "#e9f1fa28";
  ink.fillRect(0, 0, 3, 1);
  ink.fillRect(3, 3, 3, 1);
  ink.fillStyle = "#02071248";
  ink.fillRect(0, 1, 3, 1);
  ink.fillRect(3, 4, 3, 1);
  return context.createPattern(weave, "repeat");
}

function paintStrap(
  context: CanvasRenderingContext2D,
  weave: CanvasPattern | null,
  geometry: Geometry,
  tipX: number,
  tipY: number,
  bend: number,
) {
  const { width, height, restY, cardWidth } = geometry;
  const startX = width / 2 - Math.min(150, width * 0.19);
  const top = -24;
  const span = Math.max(36, tipY - top);
  const halfWidth = clamp(cardWidth * 0.115, 9, 32);
  const tipHalfWidth = clamp(halfWidth * 0.34, 4, 11);
  const slack = clamp((restY - tipY) * 0.28, -11, 33);
  const upperX = startX - 8 + bend * 0.22 - slack * 0.34;
  const lowerX = tipX - 37 + bend * 0.72 - slack;
  const upperY = top + span * 0.34;
  const lowerY = top + span * 0.75;

  context.clearRect(0, 0, width, height);
  context.beginPath();
  context.moveTo(startX - halfWidth, top);
  context.bezierCurveTo(
    upperX - halfWidth,
    upperY,
    lowerX - halfWidth * 0.76,
    lowerY,
    tipX - tipHalfWidth,
    tipY,
  );
  context.lineTo(tipX + tipHalfWidth, tipY);
  context.bezierCurveTo(
    lowerX + halfWidth * 0.76,
    lowerY,
    upperX + halfWidth,
    upperY,
    startX + halfWidth,
    top,
  );
  context.closePath();

  const fabric = context.createLinearGradient(startX - halfWidth, top, tipX + halfWidth, tipY + 1);
  fabric.addColorStop(0, "#182030");
  fabric.addColorStop(0.36, "#38465a");
  fabric.addColorStop(0.77, "#1a2637");
  fabric.addColorStop(1, "#515e6c");
  context.fillStyle = fabric;
  context.fill();
  context.lineWidth = 1.4;
  context.strokeStyle = "#070b13";
  context.stroke();

  context.save();
  context.clip();
  if (weave) {
    context.fillStyle = weave;
    context.fillRect(0, 0, width, Math.max(0, tipY + 2));
  }
  context.beginPath();
  context.moveTo(startX + halfWidth * 0.68, top);
  context.bezierCurveTo(
    upperX + halfWidth * 0.7,
    upperY,
    lowerX + halfWidth * 0.47,
    lowerY,
    tipX + tipHalfWidth * 0.59,
    tipY,
  );
  context.lineWidth = 1.3;
  context.strokeStyle = "#ccff948f";
  context.setLineDash([2.4, 1.3]);
  context.stroke();
  context.restore();
}

function readGeometry({ stage, pass, clasp }: LanyardElements): Geometry {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const restY = pass.offsetTop;
  const cardWidth = pass.offsetWidth;
  const cardHeight = pass.offsetHeight;
  return {
    width,
    height,
    restY,
    claspY: clasp.offsetTop + clasp.offsetHeight * 0.25,
    cardWidth,
    cardHeight,
    limitX: Math.max(0, (width - cardWidth) / 2 - 6),
    minY: Math.min(0, Math.max(-restY * 0.7, 21 - restY)),
    maxY: Math.max(0, height - restY - cardHeight - 6),
  };
}

function cardProjection(roll: number, pitch: number, yaw: number) {
  const radians = Math.PI / 180;
  const cosRoll = Math.cos(roll * radians);
  const sinRoll = Math.sin(roll * radians);
  const cosPitch = Math.cos(pitch * radians);
  const sinPitch = Math.sin(pitch * radians);
  const cosYaw = Math.cos(yaw * radians);
  const sinYaw = Math.sin(yaw * radians);

  return (x: number, y: number) => {
    const turnedX = x * cosYaw;
    const turnedDepth = -x * sinYaw;
    const tiltedY = y * cosPitch - turnedDepth * sinPitch;
    const depth = y * sinPitch + turnedDepth * cosPitch;
    const scale = PERSPECTIVE / (PERSPECTIVE - depth);
    return {
      x: (turnedX * cosRoll - tiltedY * sinRoll) * scale,
      y: (turnedX * sinRoll + tiltedY * cosRoll) * scale,
    };
  };
}

export function createLanyardMotion(elements: LanyardElements) {
  const { stage, canvas, pass, card } = elements;
  const view = window;
  const document = stage.ownerDocument;
  const preference = view.matchMedia("(prefers-reduced-motion: reduce)");
  const context = canvas.getContext("2d");
  const weave = context ? weavePattern(canvas, context) : null;
  const x: Axis = { value: 0, speed: 0 };
  const y: Axis = { value: 0, speed: 0 };
  const roll: Axis = { value: 0, speed: 0 };
  const pitch: Axis = { value: 0, speed: 0 };
  const yaw: Axis = { value: 0, speed: 0 };
  const bend: Axis = { value: 0, speed: 0 };
  const axes = [x, y, roll, pitch, yaw, bend];
  let geometry = readGeometry(elements);
  let grip: Grip | null = null;
  let animation = 0;
  let previousFrame = 0;

  function draw() {
    const { width, height, restY, cardWidth, cardHeight, claspY } = geometry;
    const project = cardProjection(roll.value, pitch.value, yaw.value);
    const halfWidth = cardWidth / 2;
    const corners = [
      project(-halfWidth, 0),
      project(halfWidth, 0),
      project(-halfWidth, cardHeight),
      project(halfWidth, cardHeight),
    ];
    const left = Math.min(...corners.map((corner) => corner.x));
    const right = Math.max(...corners.map((corner) => corner.x));
    const top = Math.min(...corners.map((corner) => corner.y));
    const bottom = Math.max(...corners.map((corner) => corner.y));
    const drawX = clamp(x.value, 4 - width / 2 - left, width / 2 - 4 - right);
    const drawY = clamp(y.value, 4 - restY - top, height - restY - 4 - bottom);
    pass.style.setProperty("--ccodex-lanyard-x", `${drawX}px`);
    pass.style.setProperty("--ccodex-lanyard-y", `${drawY}px`);
    pass.style.setProperty("--ccodex-lanyard-angle", `${roll.value}deg`);
    pass.style.setProperty("--ccodex-lanyard-rotate-x", `${pitch.value}deg`);
    pass.style.setProperty("--ccodex-lanyard-rotate-y", `${yaw.value}deg`);
    if (context && width && height) {
      const tip = project(0, claspY);
      paintStrap(
        context,
        weave,
        geometry,
        width / 2 + drawX + tip.x,
        restY + drawY + tip.y,
        bend.value,
      );
    }
  }

  function resize() {
    geometry = readGeometry(elements);
    const pixelBudget = 3_200_000;
    const ratio = Math.min(
      view.devicePixelRatio || 1,
      2,
      Math.sqrt(pixelBudget / Math.max(1, geometry.width * geometry.height)),
    );
    canvas.width = Math.max(1, Math.round(geometry.width * ratio));
    canvas.height = Math.max(1, Math.round(geometry.height * ratio));
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    keepWithin(x, -geometry.limitX, geometry.limitX);
    keepWithin(y, geometry.minY, geometry.maxY);
    draw();
  }

  function schedule() {
    if (!animation && !document.hidden) animation = view.requestAnimationFrame(step);
  }

  function stopAnimation() {
    if (animation) view.cancelAnimationFrame(animation);
    animation = 0;
    previousFrame = 0;
  }

  function resetPose() {
    stopAnimation();
    for (const axis of axes) {
      axis.value = 0;
      axis.speed = 0;
    }
    draw();
  }

  function step(now: number) {
    animation = 0;
    if (preference.matches) {
      draw();
      return;
    }
    const dt = previousFrame ? clamp((now - previousFrame) / 1_000, 0.001, 0.032) : 1 / 60;
    previousFrame = now;
    if (!grip) {
      spring(x, 0, 58, 8.5, dt);
      spring(y, 0, 71, 10.5, dt);
      keepWithin(x, -geometry.limitX, geometry.limitX);
      keepWithin(y, geometry.minY, geometry.maxY);
    }
    const speedScale = grip ? Math.exp(-Math.max(0, now - grip.sample.time) / 90) : 1;
    const speedX = x.speed * speedScale;
    const speedY = y.speed * speedScale;
    const targetRoll = clamp(-x.value * 0.085 - speedX * 0.008, -12, 12);
    const targetPitch = clamp(y.value * 0.12 - speedY * 0.017, -20, 20);
    const targetYaw = grip ? clamp(x.value * 0.12 + speedX * 0.035, -58, 58) : 0;
    const targetBend = clamp(-speedX * 0.051 - x.value * 0.12, -85, 85);
    spring(roll, targetRoll, 136, 15, dt);
    spring(pitch, targetPitch, 132, 17, dt);
    spring(yaw, targetYaw, grip ? 155 : 60, grip ? 16 : 7.8, dt);
    spring(bend, targetBend, 97, 12, dt);
    const angleMoving =
      moving(roll, targetRoll) ||
      moving(pitch, targetPitch) ||
      moving(yaw, targetYaw) ||
      moving(bend, targetBend);
    const cardMoving = grip ? Math.hypot(speedX, speedY) > 8 : moving(x) || moving(y);
    if (angleMoving || cardMoving) {
      draw();
      schedule();
    } else if (grip) {
      previousFrame = 0;
      draw();
    } else {
      resetPose();
    }
  }

  function updateFeedback(held: Grip) {
    const dx = held.sample.x - held.origin.x;
    const dy = held.sample.y - held.origin.y;
    if (!held.armed) {
      if (held.timer && Math.hypot(dx, dy) > HOLD_SLOP) {
        view.clearTimeout(held.timer);
        held.timer = 0;
        stage.dataset.gesture = "dragging";
      }
      return;
    }
    const ready = canEnter(dx, dy);
    stage.dataset.gesture = ready ? "ready" : "armed";
    stage.style.setProperty(
      "--ccodex-lanyard-progress",
      String(clamp(dy / ENTER_PULL_DISTANCE, 0, 1)),
    );
  }

  function grab(pointerId: number, sample: PointerSample) {
    if (grip) return false;
    stopAnimation();
    x.speed = y.speed = roll.speed = pitch.speed = yaw.speed = bend.speed = 0;
    const held = {
      pointerId,
      origin: sample,
      cardX: x.value,
      cardY: y.value,
      sample,
      armed: false,
      timer: view.setTimeout(() => {
        held.timer = 0;
        held.armed = true;
        updateFeedback(held);
      }, HOLD_TIME_MS),
    };
    grip = held;
    stage.dataset.gesture = "holding";
    if (!preference.matches) schedule();
    return true;
  }

  function move(pointerId: number, sample: PointerSample) {
    const held = grip;
    if (!held || held.pointerId !== pointerId) return;

    const nextX = clamp(held.cardX + sample.x - held.origin.x, -geometry.limitX, geometry.limitX);
    const nextY = clamp(held.cardY + sample.y - held.origin.y, geometry.minY, geometry.maxY);
    const dt = clamp((sample.time - held.sample.time) / 1_000, 0.009, 0.075);
    const velocityX = clamp((sample.x - held.sample.x) / dt, -MAX_SPEED, MAX_SPEED);
    const velocityY = clamp((sample.y - held.sample.y) / dt, -MAX_SPEED, MAX_SPEED);
    x.speed = x.speed * 0.28 + velocityX * 0.72;
    y.speed = y.speed * 0.28 + velocityY * 0.72;
    x.value = nextX;
    y.value = nextY;
    held.sample = sample;
    updateFeedback(held);
    schedule();
  }

  function clearGrip(held: Grip) {
    grip = null;
    view.clearTimeout(held.timer);
    delete stage.dataset.gesture;
    stage.style.removeProperty("--ccodex-lanyard-progress");
    if (card.hasPointerCapture(held.pointerId)) card.releasePointerCapture(held.pointerId);
  }

  function release(pointerId: number, sample: PointerSample) {
    const held = grip;
    if (!held || held.pointerId !== pointerId) return false;
    if (sample.x !== held.sample.x || sample.y !== held.sample.y) move(pointerId, sample);
    const enter = held.armed && canEnter(sample.x - held.origin.x, sample.y - held.origin.y);
    clearGrip(held);
    if (enter) {
      stopAnimation();
      return true;
    }
    if (preference.matches) {
      resetPose();
      return false;
    }
    const freshness = Math.exp(-Math.max(0, sample.time - held.sample.time - 12) / 55);
    x.speed *= freshness;
    y.speed *= freshness;
    if (Math.abs(x.speed) > 680 && Math.abs(x.speed) > Math.abs(y.speed) * 1.35) {
      yaw.speed += clamp(x.speed * 1.55, -2_150, 2_150);
    }
    schedule();
    return false;
  }

  function cancel(pointerId?: number) {
    const held = grip;
    if (!held || (pointerId !== undefined && pointerId !== held.pointerId)) return;
    clearGrip(held);
    if (preference.matches) {
      resetPose();
      return;
    }
    x.speed = y.speed = 0;
    schedule();
  }

  function onBlur() {
    cancel();
  }

  function onVisibilityChange() {
    if (!document.hidden) return;
    cancel();
    resetPose();
  }

  function onMotionPreferenceChange() {
    if (!preference.matches) return;
    stopAnimation();
    for (const axis of [roll, pitch, yaw, bend]) {
      axis.value = 0;
      axis.speed = 0;
    }
    if (grip) draw();
    else resetPose();
  }

  const stopObserving = observeResize([stage, pass], resize);
  view.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibilityChange);
  preference.addEventListener("change", onMotionPreferenceChange);
  resize();

  return {
    grab,
    move,
    release,
    cancel,
    dispose() {
      if (grip) clearGrip(grip);
      stopAnimation();
      stopObserving();
      view.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      preference.removeEventListener("change", onMotionPreferenceChange);
    },
  };
}
