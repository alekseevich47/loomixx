import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

const EASE = [0.22, 1, 0.36, 1] as const;
const SHOW_MS = 3500;
const GAP_MS = 2000;
const CALM_MS = 850;

const MESSAGES: readonly (readonly string[])[] = [
  [
    'Потолкай меня — растекаюсь',
    'Наведи курсор… или палец',
    'Я слизень. Потыкай!',
    'Шмыгни по мне — интереснее',
  ],
  [
    'Ого, ещё раз?',
    'Приятно растекаться',
    'Ещё толкни — не боюсь',
    'Хлюп. Продолжай',
  ],
  [
    'Уже знакомы, да?',
    'Форма? Какая форма…',
    'Ещё сильнее можно',
    'Я почти лужа',
  ],
  [
    'Ты серьёзно увлечён',
    'Слизень не сдаётся',
    'Бесконечный хлюп',
    'Ладно, ещё круг',
  ],
];

function pickMessage(stage: number, prev: string | null) {
  const pool = MESSAGES[Math.min(stage, MESSAGES.length - 1)]!;
  if (pool.length === 1) return pool[0]!;
  let next = pool[Math.floor(Math.random() * pool.length)]!;
  let guard = 0;
  while (next === prev && guard < 6) {
    next = pool[Math.floor(Math.random() * pool.length)]!;
    guard += 1;
  }
  return next;
}

function limeColor() {
  if (typeof window === 'undefined') return '#b8e35e';
  return getComputedStyle(document.documentElement).getPropertyValue('--lime').trim() || '#b8e35e';
}

/** Осветлить/затемнить hex-цвет на amt (для глянцевого градиента слизня). */
function shade(hex: string, amt: number) {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function smoothClosedPath(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
) {
  const n = pts.length;
  if (n < 3) return;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    if (i === 0) ctx.moveTo(p1.x, p1.y);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
  ctx.closePath();
}

function Bubble({ text }: { text: string }) {
  const reduceMotion = useReducedMotion();
  const step = reduceMotion ? 0 : 0.07;
  const pop = (order: number) => ({
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 8 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: reduceMotion ? 0.15 : 0.38, ease: EASE, delay: order * step },
    },
    exit: {
      opacity: 0,
      scale: reduceMotion ? 1 : 0.88,
      transition: { duration: 0.32, ease: EASE, delay: (2 - order) * (step / 2) },
    },
  });

  return (
    <motion.div className="about-slime__hint" aria-live="polite">
      <motion.span className="about-slime__dot about-slime__dot--1" aria-hidden="true" {...pop(0)} />
      <motion.span className="about-slime__dot about-slime__dot--2" aria-hidden="true" {...pop(1)} />
      <motion.div className="about-slime__bubble" {...pop(2)}>
        {text}
      </motion.div>
    </motion.div>
  );
}

// Жёсткость/демпфирование пружин (рад./сек).
const RADIAL_K = 150;
const RADIAL_C = 13;
const TANGENT_K = 70;
const TANGENT_C = 11;
// При наведении слизень «жиже»: жёсткость/демпфирование пружин снижаются.
const LIQUID_K = 0.2;
const LIQUID_C = 0.12;
// Дрейф центра: тяжёлый, мягкий — слизень «отплывает» и медленно возвращается.
const CENTER_K = 4;
const CENTER_C = 4;
const CENTER_PUSH = 900;
// Отталкивание поверхности от курсора (направление «от указателя», с плавным затуханием).
const REPEL_RATIO = 0.34;

export function AboutSlime() {
  const reduceMotion = useReducedMotion();
  const fieldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const hintWrapRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const pokeArmedRef = useRef(false);
  const calmSinceRef = useRef<number | null>(null);
  const calmRef = useRef(true);
  const pokeCountRef = useRef(0);
  const [pokeStage, setPokeStage] = useState(0);
  const [calm, setCalm] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const messageRef = useRef<string | null>(null);

  useEffect(() => {
    const field = fieldRef.current;
    const canvas = canvasRef.current;
    if (!field || !canvas) return;

    const fill = limeColor();
    const coarse =
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const POINTS = coarse ? 56 : 96;

    let disposed = false;
    let raf = 0;
    let W = 1;
    let H = 1;
    let blobRadius = 56;

    // Полярная модель: у каждой точки фиксированный угол, радиус и сдвиг по касательной — пружины.
    const angle = new Array<number>(POINTS);
    const baseR = new Array<number>(POINTS);
    const radius = new Array<number>(POINTS);
    const vel = new Array<number>(POINTS);
    const tang = new Array<number>(POINTS);
    const tangVel = new Array<number>(POINTS);
    const pts = new Array<{ x: number; y: number }>(POINTS);

    // Центр слизня (дрейфует от курсора, пружинит к «дому»).
    let homeX = 0;
    let homeY = 0;
    let cx = 0;
    let cy = 0;
    let cvx = 0;
    let cvy = 0;
    let lastInteracted = false;

    for (let i = 0; i < POINTS; i++) {
      angle[i] = (i / POINTS) * Math.PI * 2;
      pts[i] = { x: 0, y: 0 };
    }

    const dpr = () => Math.min(2, window.devicePixelRatio || 1);

    const size = () => {
      const rect = field.getBoundingClientRect();
      return { w: Math.max(1, rect.width), h: Math.max(1, rect.height) };
    };

    const syncCanvas = (w: number, h: number) => {
      const ratio = dpr();
      canvas.width = Math.floor(w * ratio);
      canvas.height = Math.floor(h * ratio);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const setup = () => {
      const { w, h } = size();
      W = w;
      H = h;
      syncCanvas(w, h);
      homeX = w / 2;
      homeY = h / 2;
      cx = homeX;
      cy = homeY;
      cvx = 0;
      cvy = 0;
      blobRadius = Math.min(w, h) * 0.2;
      for (let i = 0; i < POINTS; i++) {
        // Целочастотные гармоники — контур замкнут без шва и без рёбер.
        const t = i / POINTS;
        const irr =
          1 +
          0.035 * Math.sin(Math.PI * 2 * 2 * t + 1.3) +
          0.022 * Math.sin(Math.PI * 2 * 3 * t + 0.4);
        baseR[i] = blobRadius * irr;
        radius[i] = baseR[i];
        vel[i] = 0;
        tang[i] = 0;
        tangVel[i] = 0;
      }
    };

    const drawStatic = () => {
      const { w, h } = size();
      W = w;
      H = h;
      syncCanvas(w, h);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      const r = Math.min(w, h) * 0.2;
      const px = w / 2;
      const py = h / 2;
      ctx.beginPath();
      ctx.ellipse(px + 6, py + 7, r, r * 0.92, -0.18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(32,38,51,.08)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.92, -0.18, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (markRef.current) {
        markRef.current.style.left = `${px}px`;
        markRef.current.style.top = `${py}px`;
      }
      if (hintWrapRef.current) {
        hintWrapRef.current.style.left = `${px}px`;
        hintWrapRef.current.style.top = `${py}px`;
      }
    };

    const placeOverlays = () => {
      if (markRef.current) {
        markRef.current.style.left = `${cx}px`;
        markRef.current.style.top = `${cy}px`;
      }
      if (hintWrapRef.current) {
        hintWrapRef.current.style.left = `${cx}px`;
        hintWrapRef.current.style.top = `${cy}px`;
      }
    };

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < POINTS; i++) {
        const a = angle[i]!;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        pts[i]!.x = cx + ca * radius[i]! - sa * tang[i]!;
        pts[i]!.y = cy + sa * radius[i]! + ca * tang[i]!;
      }

      // Тень — повторяет деформированный контур.
      ctx.beginPath();
      smoothClosedPath(
        ctx,
        pts.map((p) => ({ x: p.x + 6, y: p.y + 7 })),
      );
      ctx.fillStyle = 'rgba(32,38,51,.08)';
      ctx.fill();

      // Глянцевый градиент «сгустка».
      const r = blobRadius;
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.08, cx, cy, r * 1.15);
      g.addColorStop(0, shade(fill, 52));
      g.addColorStop(0.55, fill);
      g.addColorStop(1, shade(fill, -18));
      ctx.beginPath();
      smoothClosedPath(ctx, pts);
      ctx.fillStyle = g;
      ctx.fill();

      placeOverlays();

      // Отслеживаем «покой»: во время толкания сообщение прячем, после — возвращаем.
      const now = performance.now();
      if (lastInteracted) {
        calmSinceRef.current = null;
        if (calmRef.current) {
          calmRef.current = false;
          setCalm(false);
        }
      } else if (calmSinceRef.current == null) {
        calmSinceRef.current = now;
      } else if (now - calmSinceRef.current >= CALM_MS) {
        if (pokeArmedRef.current) {
          pokeArmedRef.current = false;
          pokeCountRef.current += 1;
          setPokeStage(pokeCountRef.current);
        }
        if (!calmRef.current) {
          calmRef.current = true;
          setCalm(true);
        }
      }
    };

    // Полунеявный Эйлер: стабилен при нашем dt (≤1/30с).
    const step = (dt: number, time: number) => {
      const ptr = pointerRef.current;
      const reach = Math.max(70, blobRadius * 2.0);
      const reachCenter = blobRadius * 2.3;
      const maxTang = blobRadius * 0.22;
      const kScale = ptr?.active ? LIQUID_K : 1;
      const cScale = ptr?.active ? LIQUID_C : 1;

      let influenced = false;

      // Дрейф центра от курсора.
      if (ptr?.active) {
        const dx = ptr.x - cx;
        const dy = ptr.y - cy;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < reachCenter) {
          const fall = (1 - d / reachCenter) ** 2;
          const ux = (cx - ptr.x) / d;
          const uy = (cy - ptr.y) / d;
          cvx += ux * CENTER_PUSH * fall * dt;
          cvy += uy * CENTER_PUSH * fall * dt;
        }
      }
      cvx += (-CENTER_K * (cx - homeX) - CENTER_C * cvx) * dt;
      cvy += (-CENTER_K * (cy - homeY) - CENTER_C * cvy) * dt;
      cx += cvx * dt;
      cy += cvy * dt;

      for (let i = 0; i < POINTS; i++) {
        const a = angle[i]!;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const t = i / POINTS;
        const breath =
          0.014 * Math.sin(time * 1.1 + 0.8) + 0.01 * Math.sin(time * 0.62 + 2.2);
        // Низкочастотные бегущие волны — плавное «перетекание» в покое, без рёбер.
        const flow =
          0.02 * Math.sin(Math.PI * 2 * 2 * t - time * 0.5 + 1.1) +
          0.016 * Math.sin(Math.PI * 2 * 3 * t + time * 0.34 + 2.6) +
          0.01 * Math.sin(Math.PI * 2 * 5 * t - time * 0.22 + 0.8);
        let rest = baseR[i]! * (1 + breath + flow);
        let shear = 0;

        // Поверхность отталкивается от курсора: сдвиг вдоль вектора «от указателя».
        if (ptr?.active) {
          const px = cx + ca * radius[i]! - sa * tang[i]!;
          const py = cy + sa * radius[i]! + ca * tang[i]!;
          const vx = px - ptr.x;
          const vy = py - ptr.y;
          const d = Math.hypot(vx, vy);
          if (d < reach && d > 0.001) {
            const fall = (1 - d / reach) ** 2;
            const ux = vx / d;
            const uy = vy / d;
            const radComp = ux * ca + uy * sa;
            const tanComp = -ux * sa + uy * ca;
            const disp = blobRadius * REPEL_RATIO * fall;
            rest += radComp * disp;
            shear += tanComp * disp;
            influenced = true;
          }
        }

        // Плавное насыщение вместо резкого клипа — текучий, без изломов.
        shear = maxTang * Math.tanh(shear / maxTang);

        vel[i]! += (-RADIAL_K * kScale * (radius[i]! - rest) - RADIAL_C * cScale * vel[i]!) * dt;
        radius[i]! += vel[i]! * dt;

        tangVel[i]! += (-TANGENT_K * kScale * (tang[i]! - shear) - TANGENT_C * cScale * tangVel[i]!) * dt;
        tang[i]! += tangVel[i]! * dt;
      }

      if (influenced) pokeArmedRef.current = true;
      lastInteracted = influenced;
    };

    let last = performance.now();
    let time = 0;

    const loop = (now: number) => {
      if (disposed) return;
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 1 / 20) dt = 1 / 20;
      else if (dt <= 0) dt = 1 / 120;
      time += dt;
      step(dt, time);
      draw();
      raf = requestAnimationFrame(loop);
    };

    const setPointer = (clientX: number, clientY: number, active: boolean) => {
      if (!active) {
        pointerRef.current = null;
        return;
      }
      const rect = field.getBoundingClientRect();
      pointerRef.current = {
        x: clientX - rect.left,
        y: clientY - rect.top,
        active: true,
      };
    };

    const onPtrMove = (e: PointerEvent) => setPointer(e.clientX, e.clientY, true);
    const onPtrDown = (e: PointerEvent) => {
      field.setPointerCapture(e.pointerId);
      setPointer(e.clientX, e.clientY, true);
    };
    const onPtrUp = (e: PointerEvent) => {
      try {
        field.releasePointerCapture(e.pointerId);
      } catch {
        /* пусто */
      }
      pointerRef.current = null;
    };
    const onPtrLeave = () => {
      pointerRef.current = null;
    };

    if (reduceMotion) {
      drawStatic();
    } else {
      setup();
      raf = requestAnimationFrame(loop);
    }

    field.addEventListener('pointermove', onPtrMove);
    field.addEventListener('pointerdown', onPtrDown);
    field.addEventListener('pointerup', onPtrUp);
    field.addEventListener('pointercancel', onPtrUp);
    field.addEventListener('pointerleave', onPtrLeave);

    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (disposed) return;
        if (reduceMotion) {
          drawStatic();
        } else {
          setup();
        }
      }, 120);
    });
    ro.observe(field);

    return () => {
      disposed = true;
      ro.disconnect();
      window.clearTimeout(resizeTimer);
      cancelAnimationFrame(raf);
      field.removeEventListener('pointermove', onPtrMove);
      field.removeEventListener('pointerdown', onPtrDown);
      field.removeEventListener('pointerup', onPtrUp);
      field.removeEventListener('pointercancel', onPtrUp);
      field.removeEventListener('pointerleave', onPtrLeave);
    };
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion || !calm) {
      setMessage(null);
      messageRef.current = null;
      return;
    }

    let cancelled = false;
    let showTimer = 0;
    let gapTimer = 0;

    const showNext = () => {
      if (cancelled) return;
      const next = pickMessage(pokeStage, messageRef.current);
      messageRef.current = next;
      setMessage(next);
      showTimer = window.setTimeout(() => {
        if (cancelled) return;
        setMessage(null);
        gapTimer = window.setTimeout(showNext, GAP_MS);
      }, SHOW_MS);
    };

    gapTimer = window.setTimeout(showNext, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(showTimer);
      window.clearTimeout(gapTimer);
    };
  }, [calm, pokeStage, reduceMotion]);

  return (
    <div
      ref={fieldRef}
      className="about-slime"
      role="img"
      aria-label="Живой слизень Loomixx. Можно потолкать курсором или пальцем."
    >
      <div className="orbit about-slime__orbit" aria-hidden="true" />
      <canvas ref={canvasRef} className="about-slime__canvas" aria-hidden="true" />
      <span ref={markRef} className="about-slime__mark" aria-hidden="true">
        l
      </span>
      <div ref={hintWrapRef} className="about-slime__hint-wrap">
        <AnimatePresence>{message ? <Bubble key={message} text={message} /> : null}</AnimatePresence>
      </div>
    </div>
  );
}
