"use client";

/**
 * مجموعة حركة جاهزة (مستوحاة من Motion Primitives / emilkowalski) للتطبيق.
 * كل حاجة هنا: حركة فقط، من غير أي تغيير في النصوص أو الألوان أو الأماكن،
 * وكل واحدة بتحترم prefers-reduced-motion وبتبص على أجهزة اللمس.
 */

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const SPRING = { type: "spring" as const, stiffness: 420, damping: 30, mass: 0.6 };

/** أيقونة التنقل: بتكبر شوية مع الهوفر وبتنضغط مع اللمس. CSS خالص (نفس الحركة من غير مكتبة JS تتحمّل مع كل فتحة). */
export function NavMagnify({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`tys-nav-magnify ${className}`}>{children}</span>;
}

/** لمعة بتمشي على النص (شيب الحالة: On track / Behind). CSS خالص، من غير JS. */
export function TextShimmer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`tys-shimmer-text ${className}`}>{children}</span>;
}

/** الاسم في التحية: بيظهر كامل على طول، من غير ستارة ولا حرف حرف. */
export function HeroLetters({ text, className = "" }: { text: string; className?: string }) {
  return <bdi className={className}>{text}</bdi>;
}

/** دخول الهيرو: السطور موجودة جاهزة أول ما الصفحة تترسم. */
export function HeroReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

/** عنصر واحد جوه HeroReveal: ثابت، من غير رفع ولا تلاشي. */
export function HeroLine({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

/** جملة ثابتة: الكلمات ظاهرة كلها على طول، من غير ظهور كلمة كلمة. */
export function WordsReveal({ text, className = "" }: { text: string; className?: string }) {
  return <span className={className}>{text}</span>;
}

/** نص بيتغيّر في نفس المكان (شيبس الحالة مثلًا): القديم يطلع ببلور والجديد يدخل من تحت. */
export function SwapLabel({ text, className = "" }: { text: string; className?: string }) {
  const [changing, setChanging] = useState<{ from: string; to: string } | null>(null);
  const prev = useRef(text);
  useEffect(() => {
    if (prev.current === text) return;
    const from = prev.current;
    prev.current = text;
    setChanging({ from, to: text });
    const id = window.setTimeout(() => setChanging(null), 240);
    return () => window.clearTimeout(id);
  }, [text]);
  if (!changing) return <span className={className}>{text}</span>;
  return (
    <span className={`tys-swap ${className}`}>
      <span className="tys-swap-layer tys-swap-out" aria-hidden="true">{changing.from}</span>
      <span className="tys-swap-layer tys-swap-in">{changing.to}</span>
    </span>
  );
}
