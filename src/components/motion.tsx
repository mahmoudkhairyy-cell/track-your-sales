"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import "./motion.css";
import { Odometer } from "./motion-kit";

/** رقم بيظهر بقيمته النهائية على طول. لو swap، أي تغيير بعد كده بيتزحلق بالأودومتر.
 *  العدّ التصاعدي القديم اتشال: كان بيعيد رسم الصفحة كل فريم ويخلي الفتح تقيل على الموبايل القديم. */
export function CountText({ value, format, swap = false }: { value: number; format: (n: number) => string; ms?: number; delay?: number; swap?: boolean }) {
  if (swap) return <Odometer text={format(value)} />;
  return <>{format(value)}</>;
}

/** شريط التقدم: العرض النهائي على طول، من غير حركة. */
export function TrackFill({ pct }: { pct: number; delay?: number }) {
  return <i style={{ width: `${pct}%` }} />;
}

/** دايرة الـKPI الصغيرة (نفس الـmarkup): بتترسم بنسبتها النهائية على طول. */
export function KpiRingSvg({ pct }: { pct: number; delay?: number }) {
  return (
    <svg viewBox="0 0 55 55" aria-hidden="true">
      <circle cx="27.5" cy="27.5" r="24" />
      <circle className="orn-ring-fill" cx="27.5" cy="27.5" r="24" pathLength="100" strokeDasharray={`${pct} 100`} />
    </svg>
  );
}

/** الألماسة الكبيرة: نفس الشكل، بتترسم بنسبتها النهائية من غير نقطة ماشية ولا رشّة ولا توهج. */
export function MonthDiamond({ value, children }: { value: number; children?: ReactNode }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <path className="orn-diamond-track" pathLength="100" d="M100 4L196 100L100 196L4 100Z" />
        <path className="orn-diamond-fill" d="M100 4L196 100L100 196L4 100Z" pathLength="100" strokeDasharray={`${pct} 100`} />
        <path className="orn-diamond-inner" d="M100 20L180 100L100 180L20 100Z" />
        <path className="orn-diamond-corners" d="M74 4H50L4 50V74 M126 196H150L196 150V126" />
      </svg>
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
