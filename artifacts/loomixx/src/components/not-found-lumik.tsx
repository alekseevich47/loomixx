import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

const VIEW = 240;
const CENTER = VIEW / 2;
const POINTS = 64;
const BASE_R = 72;

function closedSmoothPath(pts: { x: number; y: number }[]) {
  const n = pts.length;
  if (n < 3) return '';
  const pStart = pts[0]!;
  let d = `M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return `${d} Z`;
}

function restRadius(index: number, time: number) {
  const t = index / POINTS;
  const angle = t * Math.PI * 2;
  const irr =
    1 +
    0.07 * Math.sin(Math.PI * 2 * 2 * t + 1.2) +
    0.046 * Math.sin(Math.PI * 2 * 3 * t + 0.5);
  const breath = 0.05 * Math.sin(time * 1.15) + 0.034 * Math.sin(time * 0.62 + 1.4);
  const flow =
    0.078 * Math.sin(Math.PI * 2 * 2 * t - time * 0.78 + 0.7) +
    0.056 * Math.sin(Math.PI * 2 * 3 * t + time * 0.58 + 2.1) +
    0.036 * Math.sin(Math.PI * 2 * 5 * t - time * 0.41 + 0.4) +
    0.022 * Math.sin(Math.PI * 2 * 7 * t + time * 0.33 + 1.7);
  const dripDir = Math.PI / 2 + time * 0.42;
  const drip = 0.2 * Math.max(0, Math.cos(angle - dripDir)) ** 1.35 * (0.45 + 0.55 * Math.sin(time * 0.9));
  const lobe = 0.08 * Math.sin(angle * 2 - time * 0.7);
  return BASE_R * irr * (1 + breath + flow + drip + lobe);
}

function blobSquash(time: number) {
  return {
    x: 1 + 0.055 * Math.sin(time * 0.82),
    y: 0.97 + 0.045 * Math.sin(time * 0.82 + Math.PI),
  };
}

function ensureFaceCover(radius: number[], squash: { x: number; y: number }) {
  const faceFloor = 66 / Math.max(0.9, squash.y);
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    const up = Math.max(0, -Math.sin(angle));
    if (up < 0.08) continue;
    const side = Math.abs(Math.cos(angle));
    const need = faceFloor + side * 5;
    const weight = Math.min(1, (up - 0.08) / 0.42);
    radius[i] = radius[i]! * (1 - weight) + Math.max(radius[i]!, need) * weight;
  }
}

function inflateFace(radius: number[], amount: number) {
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    const up = Math.max(0, -Math.sin(angle));
    if (up <= 0) continue;
    radius[i]! += amount * (0.4 + 0.6 * up);
  }
}

function placeBlobPoints(
  radius: number[],
  squash: { x: number; y: number },
  pts: { x: number; y: number }[],
) {
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    pts[i]!.x = CENTER + Math.cos(angle) * radius[i]! * squash.x;
    pts[i]!.y = CENTER + Math.sin(angle) * radius[i]! * squash.y;
    cx += pts[i]!.x;
    cy += pts[i]!.y;
  }
  return { cx: cx / POINTS, cy: cy / POINTS };
}

function eyesStayOnSlime(
  svg: SVGSVGElement,
  blob: SVGPathElement,
  eyes: Array<HTMLElement | null>,
) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return true;
  const inverse = ctm.inverse();
  const probe = svg.createSVGPoint();
  for (const eye of eyes) {
    if (!eye) continue;
    const box = eye.getBoundingClientRect();
    const samples = [
      [box.left + box.width * 0.5, box.top + box.height * 0.5],
      [box.left + 1, box.top + 1],
      [box.right - 1, box.top + 1],
      [box.left + 1, box.bottom - 1],
      [box.right - 1, box.bottom - 1],
      [box.left + box.width * 0.5, box.top + 1],
      [box.left + box.width * 0.5, box.bottom - 1],
      [box.left + 1, box.top + box.height * 0.5],
      [box.right - 1, box.top + box.height * 0.5],
    ];
    for (const [x, y] of samples) {
      probe.x = x!;
      probe.y = y!;
      const local = probe.matrixTransform(inverse);
      if (!blob.isPointInFill(local)) return false;
    }
  }
  return true;
}

function blobPoints(time: number) {
  const pts = new Array<{ x: number; y: number }>(POINTS);
  const squash = blobSquash(time);
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * Math.PI * 2;
    const r = restRadius(i, time);
    pts[i] = {
      x: CENTER + Math.cos(angle) * r * squash.x,
      y: CENTER + Math.sin(angle) * r * squash.y,
    };
  }
  return pts;
}

const STATIC_POINTS = blobPoints(0);
const STATIC_PATH = closedSmoothPath(STATIC_POINTS);
const STATIC_SHADOW = closedSmoothPath(STATIC_POINTS.map((p) => ({ x: p.x + 5, y: p.y + 7 })));

function clampLook(dx: number, dy: number, max: number) {
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return { x: 0, y: 0 };
  const scale = Math.min(1, dist / 220);
  const mag = max * scale;
  return { x: (dx / dist) * mag, y: (dy / dist) * mag };
}

function nextBlinkDelay() {
  return 2.1 + Math.random() * 3.4;
}

function blinkLid(elapsed: number, duration: number) {
  if (elapsed <= 0 || elapsed >= duration) return 0;
  const t = elapsed / duration;
  return t < 0.4 ? t / 0.4 : 1 - (t - 0.4) / 0.6;
}

export function NotFoundLumik() {
  const reduceMotion = useReducedMotion();
  const blobRef = useRef<SVGPathElement>(null);
  const shadowRef = useRef<SVGPathElement>(null);
  const eyesWrapRef = useRef<HTMLDivElement>(null);
  const leftEyeRef = useRef<HTMLSpanElement>(null);
  const rightEyeRef = useRef<HTMLSpanElement>(null);
  const leftPupilRef = useRef<HTMLSpanElement>(null);
  const rightPupilRef = useRef<HTMLSpanElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const lookRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY, active: true };
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => window.removeEventListener('pointermove', onPointer);
  }, []);

  useEffect(() => {
    if (reduceMotion !== false) return;

    let disposed = false;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    const radius = new Array<number>(POINTS);
    const vel = new Array<number>(POINTS);
    for (let i = 0; i < POINTS; i++) {
      radius[i] = restRadius(i, 0);
      vel[i] = 0;
    }

    const applyPupils = (lx: number, ly: number) => {
      const transform = `translate(${lx.toFixed(2)}px, ${ly.toFixed(2)}px)`;
      if (leftPupilRef.current) leftPupilRef.current.style.transform = transform;
      if (rightPupilRef.current) rightPupilRef.current.style.transform = transform;
    };

    const applyBlink = (lid: number) => {
      const scale = Math.max(0.08, 1 - lid * 0.92);
      const transform = `scaleY(${scale.toFixed(3)})`;
      if (leftEyeRef.current) leftEyeRef.current.style.transform = transform;
      if (rightEyeRef.current) rightEyeRef.current.style.transform = transform;
    };

    let blinkAt = 1.15 + Math.random() * 1.4;
    let blinkStart = -1;
    let blinkDuration = 0.16;
    let pendingDouble = false;

    const loop = (now: number) => {
      if (disposed) return;
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 1 / 20) dt = 1 / 20;
      else if (dt <= 0) dt = 1 / 120;
      time += dt;

      const pts = Array.from({ length: POINTS }, () => ({ x: 0, y: 0 }));
      const squash = blobSquash(time);
      for (let i = 0; i < POINTS; i++) {
        const rest = restRadius(i, time);
        vel[i]! += (-48 * (radius[i]! - rest) - 7.2 * vel[i]!) * dt;
        radius[i]! += vel[i]! * dt;
      }
      ensureFaceCover(radius, squash);
      let center = placeBlobPoints(radius, squash, pts);

      const drawBlob = () => {
        blobRef.current?.setAttribute('d', closedSmoothPath(pts));
        shadowRef.current?.setAttribute(
          'd',
          closedSmoothPath(pts.map((p) => ({ x: p.x + 5, y: p.y + 7 }))),
        );
        if (eyesWrapRef.current) {
          eyesWrapRef.current.style.left = `${((center.cx / VIEW) * 100).toFixed(2)}%`;
          eyesWrapRef.current.style.top = `${(((center.cy - 16) / VIEW) * 100).toFixed(2)}%`;
        }
      };
      drawBlob();

      const svg = blobRef.current?.ownerSVGElement;
      const blob = blobRef.current;
      if (svg && blob) {
        for (let pass = 0; pass < 4; pass++) {
          if (eyesStayOnSlime(svg, blob, [leftEyeRef.current, rightEyeRef.current])) break;
          inflateFace(radius, 2.4);
          center = placeBlobPoints(radius, squash, pts);
          drawBlob();
        }
      }

      const rect = svg?.getBoundingClientRect();
      const pointer = pointerRef.current;
      let target = { x: 0, y: 0 };
      if (rect && pointer.active) {
        const eyeX = rect.left + rect.width * (center.cx / VIEW);
        const eyeY = rect.top + rect.height * ((center.cy - 16) / VIEW);
        target = clampLook(pointer.x - eyeX, pointer.y - eyeY, 7.5);
      }
      lookRef.current.x += (target.x - lookRef.current.x) * Math.min(1, dt * 9);
      lookRef.current.y += (target.y - lookRef.current.y) * Math.min(1, dt * 9);
      applyPupils(lookRef.current.x, lookRef.current.y);

      if (blinkStart < 0 && time >= blinkAt) {
        blinkStart = time;
        blinkDuration = 0.13 + Math.random() * 0.05;
        pendingDouble = !pendingDouble && Math.random() < 0.22;
      }
      if (blinkStart >= 0) {
        const elapsed = time - blinkStart;
        applyBlink(blinkLid(elapsed, blinkDuration));
        if (elapsed >= blinkDuration) {
          applyBlink(0);
          blinkStart = -1;
          blinkAt = pendingDouble ? time + 0.12 : time + nextBlinkDelay();
          pendingDouble = false;
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion !== true) return;

    const onPointer = () => {
      const svg = blobRef.current?.ownerSVGElement;
      const rect = svg?.getBoundingClientRect();
      const pointer = pointerRef.current;
      if (!rect || !pointer.active) return;
      const eyeX = rect.left + rect.width * 0.5;
      const eyeY = rect.top + rect.height * 0.42;
      const look = clampLook(pointer.x - eyeX, pointer.y - eyeY, 7.5);
      const transform = `translate(${look.x.toFixed(2)}px, ${look.y.toFixed(2)}px)`;
      if (leftPupilRef.current) leftPupilRef.current.style.transform = transform;
      if (rightPupilRef.current) rightPupilRef.current.style.transform = transform;
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => window.removeEventListener('pointermove', onPointer);
  }, [reduceMotion]);

  return (
    <div className="notfound-lumik" role="img" aria-label="Люмик смотрит на курсор">
      <svg className="notfound-lumik__svg" viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
        <defs>
          <radialGradient id="notfound-lumik-fill" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#d7f08a" />
            <stop offset="55%" stopColor="var(--lime)" />
            <stop offset="100%" stopColor="#8fbf3e" />
          </radialGradient>
        </defs>
        <path ref={shadowRef} className="notfound-lumik__shadow" d={STATIC_SHADOW} />
        <path ref={blobRef} className="notfound-lumik__blob" d={STATIC_PATH} />
      </svg>
      <div ref={eyesWrapRef} className="notfound-lumik__eyes" aria-hidden="true">
        <span ref={leftEyeRef} className="notfound-lumik__eye">
          <span ref={leftPupilRef} className="notfound-lumik__pupil" />
        </span>
        <span ref={rightEyeRef} className="notfound-lumik__eye">
          <span ref={rightPupilRef} className="notfound-lumik__pupil" />
        </span>
      </div>
    </div>
  );
}
