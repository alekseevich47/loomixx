/** Морф кнопки «Обсудить проект» в окно и обратно. Математика Flow из шаблона, без стекла. */

export type FlowBox = { x: number; y: number; w: number; h: number; r: number };

const SET = { speed: 22, bounce: 0.8, neck: 1 };
const CALM = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

class Spring {
  x = 0;
  v = 0;
  to = 0;
  step(dt: number, speed: number, bounce: number) {
    this.v += (speed * speed * (this.to - this.x) - 2 * bounce * speed * this.v) * dt;
    this.x += this.v * dt;
  }
  still(near = 0.012) {
    return Math.abs(this.to - this.x) < near && Math.abs(this.v) < near * 20;
  }
  stop() {
    this.x = this.to;
    this.v = 0;
  }
}

function edge(x: number, y: number, g: FlowBox) {
  const a = Math.abs(x - g.x) - g.w / 2 + g.r;
  const b = Math.abs(y - g.y) - g.h / 2 + g.r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - g.r;
}

function both(x: number, y: number, drop: FlowBox, rest: FlowBox, neck: number) {
  const a = edge(x, y, drop);
  const b = edge(x, y, rest);
  const near = Math.max(0, neck - Math.abs(a - b));
  return Math.min(a, b) - (near * near) / 4 / neck;
}

function between(t: number, sag: number, lift: number, A: FlowBox, B: FlowBox) {
  t = Math.max(t, 0);
  const q = Math.min(t, 1);
  const R = Math.min(A.w, A.h) / 2;
  const down = B.y < A.y ? -1 : 1;
  const less = 1 - 0.34 * q;
  const w = mix(0.85 * R, B.w, t);
  const h = mix(0.85 * R, B.h, t);
  const y = mix(A.y, B.y, t);
  const top = mix(A.y, B.y, 0.37 * q);
  const early = clamp(t / 0.05 / Math.max(1, SET.neck));
  const hang = Math.min(sag * Math.abs(B.y - A.y), Math.max(0, h / 2 - (y - top) * down));
  return {
    drop: { x: mix(A.x, B.x, t), y: y + hang * down, w, h, r: Math.min(B.r + hang, w / 2, h / 2) },
    rest: { x: mix(A.x, B.x, 0.37 * q), y: top + lift * R * down, w: A.w * less, h: A.h * less, r: A.r * less },
    neck: Math.max(0.001, SET.neck * R * 1.2 * early * (1 - clamp((t - 0.55) / 0.45))),
  };
}

function hitRadius(drop: FlowBox, rest: FlowBox, neck: number, dx: number, dy: number, far: number) {
  let lo = 0;
  let hi = far;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (both(drop.x + dx * mid, drop.y + dy * mid, drop, rest, neck) > 0) hi = mid;
    else lo = mid;
  }
  return lo;
}

function contour(drop: FlowBox, rest: FlowBox, neck: number) {
  const far = drop.w + drop.h + rest.w + rest.h;
  const pts: { x: number; y: number }[] = [];
  const n = 96;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const r = hitRadius(drop, rest, neck, dx, dy, far);
    pts.push({ x: drop.x + dx * r, y: drop.y + dy * r });
  }
  const p0 = pts[0]!;
  let d = `M${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n]!;
    const b = pts[i]!;
    const c = pts[(i + 1) % n]!;
    const e = pts[(i + 2) % n]!;
    d += `C${(b.x + (c.x - a.x) / 6).toFixed(2)} ${(b.y + (c.y - a.y) / 6).toFixed(2)} ${(c.x - (e.x - b.x) / 6).toFixed(2)} ${(c.y - (e.y - b.y) / 6).toFixed(2)} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`;
  }
  return `${d}Z`;
}

function setMotion(el: HTMLElement, x: number, y: number, sx: number, sy: number, seen: number, blur: number) {
  el.style.transform =
    Math.abs(x) + Math.abs(y) + Math.abs(sx - 1) + Math.abs(sy - 1) > 0.001
      ? `translate(${x}px, ${y}px) scale(${sx}, ${sy})`
      : '';
  el.style.opacity = String(seen);
  el.style.filter = blur > 0.3 ? `blur(${blur}px)` : '';
}

export type DiscussFlowNodes = {
  dialog: HTMLElement;
  path: SVGPathElement;
  ghost: HTMLElement;
};

export class DiscussFlow {
  t = new Spring();
  sag = new Spring();
  lift = new Spring();
  way = new Spring();
  A: FlowBox = { x: 0, y: 0, w: 44, h: 44, r: 22 };
  B: FlowBox = { x: 0, y: 0, w: 1, h: 1, r: 28 };
  private raf = 0;
  private then = 0;
  private running = false;
  private nodes: DiscussFlowNodes | null = null;
  private onRest: (() => void) | null = null;

  get open() {
    return this.t.to === 1;
  }

  bind(nodes: DiscussFlowNodes) {
    this.nodes = nodes;
  }

  measure(A: FlowBox, dialog: HTMLElement) {
    this.A = A;
    const prev = dialog.style.transform;
    const prevOpacity = dialog.style.opacity;
    dialog.style.transform = '';
    dialog.style.opacity = '0';
    const rect = dialog.getBoundingClientRect();
    const radius = Number.parseFloat(getComputedStyle(dialog).borderTopLeftRadius) || 28;
    dialog.style.transform = prev;
    dialog.style.opacity = prevOpacity;
    this.B = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      w: Math.max(rect.width, 1),
      h: Math.max(rect.height, 1),
      r: Math.min(radius, rect.width / 2, rect.height / 2),
    };
  }

  turn(on: boolean, onRest?: () => void) {
    this.onRest = onRest ?? null;
    if (this.open === on && this.t.still() && this.way.still()) {
      onRest?.();
      return;
    }
    this.t.to = this.way.to = on ? 1 : 0;
    if (CALM()) {
      this.t.stop();
      this.way.stop();
      this.sag.stop();
      this.lift.stop();
      this.put();
      this.finish();
      return;
    }
    this.wake();
  }

  snap(on: boolean) {
    this.t.to = this.t.x = on ? 1 : 0;
    this.way.to = this.way.x = on ? 1 : 0;
    this.t.v = this.way.v = this.sag.x = this.sag.v = this.lift.x = this.lift.v = 0;
    this.sag.to = this.lift.to = 0;
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.onRest = null;
  }

  private wake() {
    if (this.running) return;
    this.running = true;
    this.then = performance.now();
    this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number) {
    if (!this.running) return;
    const dt = clamp((now - this.then) / 1000, 0, 0.04);
    this.then = now;
    for (let i = 0; i < 10; i++) this.step(dt / 10);
    this.put();
    if (this.rest()) {
      this.running = false;
      this.raf = 0;
      this.finish();
      return;
    }
    this.raf = requestAnimationFrame((next) => this.frame(next));
  }

  private step(dt: number) {
    const on = this.open;
    this.t.step(dt, on ? SET.speed : SET.speed * 0.6, on ? SET.bounce : Math.min(1, SET.bounce + 0.03));
    this.way.step(dt, 42, 1);
    this.sag.to = on ? Math.max(0, (1.9 * this.t.v) / SET.speed) : Math.max(0, (-0.9 * this.t.v) / SET.speed) * clamp(this.t.x) ** 1.6;
    this.sag.step(dt, on ? 45 : 76, 1);
    this.lift.to = on ? 0 : (1.6 * this.t.v) / SET.speed;
    this.lift.step(dt, 26, 0.8);
  }

  private rest() {
    if (![this.t, this.sag, this.lift, this.way].every((s) => s.still())) return false;
    for (const s of [this.t, this.sag, this.lift, this.way]) s.stop();
    return true;
  }

  private finish() {
    const done = this.onRest;
    this.onRest = null;
    done?.();
  }

  shape() {
    const { t, A, B } = this;
    if (!t.x && !t.to) return { drop: A, rest: A, neck: 0.001 };
    return between(t.x, this.sag.x, this.lift.x, A, B);
  }

  put() {
    const nodes = this.nodes;
    if (!nodes) return;
    const { drop, rest, neck } = this.shape();
    const { A, B, dialog, path, ghost } = { ...nodes, A: this.A, B: this.B };
    const t = clamp(this.t.x);
    const w = clamp(this.way.x);
    const sx = drop.w / B.w;
    const sy = drop.h / B.h;
    dialog.style.setProperty('--tw-translate-x', '0px');
    dialog.style.setProperty('--tw-translate-y', '0px');
    dialog.style.translate = '0';
    dialog.style.transform = `translate(calc(-50% + ${drop.x - B.x}px), calc(-50% + ${drop.y - B.y}px)) scale(${sx}, ${sy})`;
    dialog.style.opacity = String(clamp((t - 0.04) / 0.38));
    dialog.style.filter = 4 * (1 - t) > 0.3 ? `blur(${4 * (1 - t)}px)` : '';
    // Radix ставит pointer-events:auto на контент, пока body { pointer-events:none }.
    dialog.style.pointerEvents = t > 0.92 && this.open ? 'auto' : 'none';
    dialog.dataset.flowReady = '1';

    const overlay = document.querySelector<HTMLElement>('.discuss-overlay');
    if (overlay) overlay.style.opacity = String(clamp(t));

    const k = mix(1 - 0.42 * t, 1, w);
    ghost.style.left = `${A.x - A.w / 2}px`;
    ghost.style.top = `${A.y - A.h / 2}px`;
    ghost.style.width = `${A.w}px`;
    ghost.style.height = `${A.h}px`;
    ghost.style.borderRadius = `${A.r}px`;
    setMotion(ghost, rest.x - A.x, rest.y - A.y, k, k, mix((1 - t) ** 0.85, 1 - clamp(t / 0.28), w), 0);

    path.setAttribute('d', contour(drop, rest, neck));
    const svg = path.ownerSVGElement;
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
      const trail = clamp(neck / Math.max(8, Math.min(A.w, A.h) * 0.55)) * (1 - clamp((t - 0.78) / 0.22)) * clamp(t / 0.06);
      svg.style.opacity = String(trail);
    }
  }

  clearDialog(dialog: HTMLElement) {
    dialog.style.transform = '';
    dialog.style.opacity = '';
    dialog.style.filter = '';
    dialog.style.pointerEvents = 'auto';
    dialog.style.translate = '0';
    delete dialog.dataset.flowReady;
    const overlay = document.querySelector<HTMLElement>('.discuss-overlay');
    if (overlay) overlay.style.opacity = '';
  }
}
