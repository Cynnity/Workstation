import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";

/** A number that counts from its old value to the new one. */
export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    if (shownRef.current === value) return;
    const show = (next: number) => {
      shownRef.current = next;
      setShown(next);
    };
    if (reduced) {
      show(value);
      return;
    }
    const controls = animate(shownRef.current, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: show,
    });
    return () => controls.stop();
  }, [value, reduced]);

  // Screen readers get the real value, not every step on the way
  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
