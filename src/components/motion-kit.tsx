"use client";

/**
 * مجموعة حركة جاهزة (مستوحاة من Motion Primitives / emilkowalski) للتطبيق.
 * كل حاجة هنا: حركة فقط، من غير أي تغيير في النصوص أو الألوان أو الأماكن،
 * وكل واحدة بتحترم prefers-reduced-motion وبتبص على أجهزة اللمس.
 */

import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

const SPRING = { type: "spring" as const, stiffness: 420, damping: 30, mass: 0.6 };

/** ضغطة الزرار: 0.97 في 160ms — رد فعل فوري من غير ما يتحرك المكان. */
export function Pressable({ children, ...props }: HTMLMotionProps<"button"> & { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      {...props}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
    >
      {children}
    </motion.button>
  );
}

/** أيقونة التنقل: بتكبر شوية مع الهوفر وبتنضغط مع اللمس (سبرينج خفيف). */
export function NavMagnify({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      className={className}
      whileHover={reduce ? undefined : { scale: 1.12, y: -2 }}
      whileTap={reduce ? undefined : { scale: 0.9 }}
      transition={SPRING}
    >
      {children}
    </motion.span>
  );
}

/** لمعة بتمشي على النص (شيب الحالة: On track / Behind). CSS خالص، من غير JS. */
export function TextShimmer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`tys-shimmer-text ${className}`}>{children}</span>;
}

/** الاسم في التحية: بيظهر حرف حرف من غير ما يتقطّع.
 *  العربي مايتقسمش لسبانات (الحروف بتفصل عن بعض)، فبنكشفه بستارة بتتحرك خطوة خطوة:
 *  steps(عدد الحروف) على 292ms = نفس إحساس 220ms للحرف + 18ms بين الحرف واللي بعده،
 *  والكلمة نفسها بتفضل موصولة زي ما هي. مع تقليل الحركة بيظهر عادي على طول. */
export function HeroLetters({ text, className = "" }: { text: string; className?: string }) {
  const reduce = useReducedMotion();
  const count = Math.max(1, Array.from(text).length);
  const rtl = /[\u0600-\u06FF]/.test(text);
  const from = rtl ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
  if (reduce) return <bdi className={className}>{text}</bdi>;
  return (
    <bdi className={`tys-letters ${className}`}>
      <span
        className="tys-letters-wipe"
        style={{ ["--wipe-from" as string]: from, animationTimingFunction: `steps(${count}, end)` } as CSSProperties}
      >
        {text}
      </span>
    </bdi>
  );
}

/** دخول الهيرو: السطر الأول هو الليد، والسطر اللي بعده بيتبعه بفارق بسيط. */
export function HeroReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="shown"
      variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } } }}
    >
      {children}
    </motion.div>
  );
}

/** عنصر واحد جوه HeroReveal: بيرتفع 8px مع تلاشي، من غير أي حركة للمحتوى اللي المستخدم بيقراه. */
export function HeroLine({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 8 },
        shown: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** جملة بتظهر كلمة كلمة: كل كلمة تطلع 3px مع تلاشي، والفارق 25ms. الكلمات نفسها ما بتتغيرش. */
export function WordsReveal({ text, className = "", stagger = 0.025, delay = 0 }: { text: string; className?: string; stagger?: number; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{text}</span>;
  const words = text.split(" ");
  return (
    <motion.span
      className={className}
      initial="hidden"
      animate="shown"
      variants={{ hidden: {}, shown: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
    >
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          style={{ display: "inline-block" }}
          variants={{
            hidden: { opacity: 0, y: 3 },
            shown: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } },
          }}
        >
          {w}
          {i < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </motion.span>
  );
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

/** ضغطة على أي حاوية (كارت أو مربع): .98 وترجع، من غير أي حركة للمحتوى. */
export function PressBox({ children, className = "", ...rest }: HTMLMotionProps<"div"> & { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} whileTap={reduce ? undefined : { scale: 0.98 }} transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }} {...rest}>
      {children}
    </motion.div>
  );
}

/** عدّاد أودومتر: كل رقم عمود 0-9 بيتزحلق للرقم الجديد. أول عرض من غير حركة، والحركة بس لما القيمة تتغير. */
export function Odometer({ text, className = "" }: { text: string; className?: string }) {
  const chars = Array.from(text);
  const n = chars.length;
  return (
    <span className={`tys-odo ${className}`} dir="ltr" role="text" aria-label={text}>
      {chars.map((c, i) => {
        const key = n - i;
        if (c < "0" || c > "9") return <span key={key} className="tys-odo-sym" aria-hidden="true">{c}</span>;
        return (
          <span key={key} className="tys-odo-digit" aria-hidden="true" style={{ ["--d" as string]: Number(c), ["--i" as string]: n - i }}>
            <span className="tys-odo-col">
              {"0123456789".split("").map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
