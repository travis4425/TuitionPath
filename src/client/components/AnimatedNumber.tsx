import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
  durationMs?: number;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly interpolates numeric KPI values using requestAnimationFrame (easeOutExpo)
 * while respecting prefers-reduced-motion and avoiding layout shifts via tabular-nums.
 */
export function AnimatedNumber({
  value,
  format,
  durationMs = 420,
  className,
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const currentRef = useRef<number>(safeTarget);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = safeTarget;

    if (
      Math.abs(endVal - startVal) < 0.0001 ||
      prefersReducedMotion() ||
      typeof window === "undefined"
    ) {
      currentRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutExpo for snappy, weighted numerical arrival
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs]);

  return <span className={className}>{format(display)}</span>;
}
