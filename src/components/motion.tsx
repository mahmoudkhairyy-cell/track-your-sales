"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import "./motion.css";

/** حركة فقط: بتحسب تقدم 0→1 بـ easeOutQuart. لو الجهاز طالب تقليل الحركة، النتيجة النهائية فورًا. */
export function useEased(ms = 1500, delay = 0) {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      raf.current = requestAnimationFrame(() => setT(1));
      return () => cancelAnimationFrame(raf.current);
    }
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts + delay;
      const p = Math.min(Math.max((ts - start) / ms, 0), 1);
      setT(1 - Math.pow(1 - p, 4));
      if (p < 1) raf.current = requestAnimationFrame(step);
      else setT(1);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [ms, delay]);
  return t;
}

/** تدرّج بين قيمة قديمة وجديدة: أول مرة من 0 للمدة الطويلة، وبعد كده من القيمة القديمة للجديدة.
 *  ده اللي بيخلي الشرايط والدواير تتملي من مكانها بدل ما ترجع صفر كل ما الشهر يتغير. */
export function useTween(target: number, mountMs = 1300, mountDelay = 0, changeMs = 400) {
  const [v, setV] = useState(0);
  const started = useRef(false);
  const last = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const from = started.current ? last.current : 0;
    const to = target;
    const dur = started.current ? changeMs : mountMs;
    const delay = started.current ? 0 : mountDelay;
    started.current = true;
    last.current = target;
    if (reduce) {
      raf.current = requestAnimationFrame(() => setV(to));
      return () => cancelAnimationFrame(raf.current);
    }
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts + delay;
      const p = Math.min(Math.max((ts - start) / dur, 0), 1);
      const e = 1 - Math.pow(1 - p, 4);
      setV(from + (to - from) * e);
      if (p < 1) raf.current = requestAnimationFrame(step);
      else setV(to);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, mountMs, mountDelay, changeMs]);
  return v;
}

/** رقم بيعد لحد قيمته. القيمة النهائية بالظبط هي اللي بتتعرض في الآخر. */
export function CountText({ value, format, ms = 1500, delay = 0, swap = false }: { value: number; format: (n: number) => string; ms?: number; delay?: number; swap?: boolean }) {
  const t = useEased(ms, delay);
  const prev = useRef(value);
  const [changing, setChanging] = useState<{ from: number; to: number } | null>(null);
  useEffect(() => {
    if (prev.current === value) return;
    const from = prev.current;
    prev.current = value;
    if (!swap) return;
    setChanging({ from, to: value });
    const id = window.setTimeout(() => setChanging(null), 240);
    return () => window.clearTimeout(id);
  }, [value, swap]);
  if (changing) {
    return (
      <span className="tys-swap">
        <span className="tys-swap-layer tys-swap-out" aria-hidden="true">{format(changing.from)}</span>
        <span className="tys-swap-layer tys-swap-in">{format(changing.to)}</span>
      </span>
    );
  }
  const shown = t >= 1 ? value : Number.isInteger(value) ? Math.round(value * t) : Math.round(value * t * 10) / 10;
  return <>{format(shown)}</>;
}

/** عرض شريط التقدم (نفس الشكل) بيتملّي بالحركة. */
export function TrackFill({ pct, delay = 0 }: { pct: number; delay?: number }) {
  const shown = useTween(pct, 1300, delay, 400);
  return <i style={{ width: `${shown}%` }} />;
}

/** دايرة الـKPI الصغيرة (نفس الـmarkup القديم) بتتملّي بالحركة. */
export function KpiRingSvg({ pct, delay = 0 }: { pct: number; delay?: number }) {
  const shown = useTween(pct, 1300, delay, 400);
  return (
    <svg viewBox="0 0 55 55" aria-hidden="true">
      <circle cx="27.5" cy="27.5" r="24" />
      <circle className="orn-ring-fill" cx="27.5" cy="27.5" r="24" pathLength="100" strokeDasharray={`${shown} 100`} />
    </svg>
  );
}

/** الألماسة الكبيرة (نفس الـmarkup القديم) + نقطة على طرف التعبئة وقت الحركة + رشّة نجاح عند الانتهاء + توهج مرة. */
export function MonthDiamond({ value, children }: { value: number; children?: ReactNode }) {
  const t = useEased(1900, 150);
  const pct = Math.min(100, Math.max(0, value));
  const shown = pct * t;
  const done = t >= 1;
  const pathRef = useRef<SVGPathElement>(null);
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const p = pathRef.current;
    if (!p || shown < 1 || done) {
      const id = requestAnimationFrame(() => setPt(null));
      return () => cancelAnimationFrame(id);
    }
    const q = p.getPointAtLength((p.getTotalLength() * shown) / 100);
    const id = requestAnimationFrame(() => setPt({ x: q.x, y: q.y }));
    return () => cancelAnimationFrame(id);
  }, [shown, done]);
  const burst = done && value > 0;
  return (
    <>
      <svg viewBox="0 0 200 200" aria-hidden="true" className={done && value > 0 ? "tys-glow-once" : undefined}>
        <path className="orn-diamond-track" pathLength="100" d="M100 4L196 100L100 196L4 100Z" />
        <path ref={pathRef} className="orn-diamond-fill" d="M100 4L196 100L100 196L4 100Z" pathLength="100" strokeDasharray={`${shown} 100`} />
        <path className="orn-diamond-inner" d="M100 20L180 100L100 180L20 100Z" />
        <path className="orn-diamond-corners" d="M74 4H50L4 50V74 M126 196H150L196 150V126" />
        {pt ? <circle cx={pt.x} cy={pt.y} r="5" fill="#fff" stroke="#ff7900" strokeWidth="2.5" /> : null}
      </svg>
      {burst ? (
        <div className="tys-burst" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const d = 62 + (i % 3) * 12;
            return <span key={i} style={{ ["--tx" as string]: `${Math.cos(a) * d}px`, ["--ty" as string]: `${Math.sin(a) * d}px`, background: i % 2 ? "#ff7900" : "#ffb25e", animationDelay: `${i * 0.015}s` }} />;
          })}
        </div>
      ) : null}
      {children}
    </>
  );
}

/** نبضة صغيرة لما القيمة تتغير (مش بتشتغل أول ما الصفحة تفتح). */
export function Bounce({ value, children }: { value: string | number; children: ReactNode }) {
  const prev = useRef(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      const id = requestAnimationFrame(() => setN((x) => x + 1));
      return () => cancelAnimationFrame(id);
    }
  }, [value]);
  return <span key={n} className={n > 0 ? "tys-bounce" : undefined} style={{ display: "inline-block" }}>{children}</span>;
}

/** مؤشر الكتابة: ٣ نقط بتنوّر وتطفي. */
export function TypingDots() {
  return (
    <span className="tys-dots" aria-hidden="true"><i /><i /><i /></span>
  );
}
