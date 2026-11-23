"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";

/** Draws its children left to right once, the first time they enter the viewport. */
export function DrawIn({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const open = "inset(-8px -8px -8px -8px)";
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={false}
      animate={{ clipPath: reduce || inView ? open : "inset(-8px 100% -8px -8px)" }}
      transition={{ duration: reduce ? 0 : 0.32, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </motion.div>
  );
}
