"use client";

/**
 * مجموعة حركة جاهزة (مستوحاة من Motion Primitives / emilkowalski) للتطبيق.
 * كل حاجة هنا: حركة فقط، من غير أي تغيير في النصوص أو الألوان أو الأماكن،
 * وكل واحدة بتحترم prefers-reduced-motion وبتبص على أجهزة اللمس.
 */

import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";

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
