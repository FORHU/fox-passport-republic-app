"use client";

import { motion, useReducedMotion } from "motion/react";

const COLORS = ["#C4E85A", "#C4E85A", "#ffffff", "#9AA8FF"];

/** Fixed pieces, so the burst looks the same every time (and on replay). */
const PIECES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.21;
  const distance = 110 + ((i * 37) % 70);
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance * 0.8 + 90,
    rotate: ((i * 53) % 360) - 180,
    color: COLORS[i % COLORS.length],
    w: i % 2 ? 6 : 9,
    h: i % 2 ? 10 : 6,
    delay: (i % 5) * 0.02,
  };
});

/**
 * A short burst of lime confetti from the stamp when the guest says yes.
 * Decoration only: nothing for screen readers, and nothing at all for
 * someone who asked for reduced motion.
 */
export function Confetti() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-16 top-16 z-10 h-0 w-0"
    >
      {PIECES.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-[2px]"
          style={{ width: p.w, height: p.h, background: p.color }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.6 }}
          animate={{ x: p.x, y: p.y, rotate: p.rotate, opacity: 0, scale: 1 }}
          transition={{
            duration: 1.3,
            delay: 0.12 + p.delay,
            ease: [0.15, 0.6, 0.35, 1],
          }}
        />
      ))}
    </div>
  );
}
