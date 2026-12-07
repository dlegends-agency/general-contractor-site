import { useEffect, useState } from "react";

/** Cycles the last word of the hero headline. Screen readers, and visitors who prefer reduced motion, get the first word only. */
export function RotatingWord({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % words.length), 2400);
    return () => window.clearInterval(id);
  }, [words.length]);

  return (
    <>
      <span className="sr-only">{words[0]}</span>
      <span aria-hidden className="block text-primary">
        <span key={index} className="anim-word inline-block">{words[index]}</span>
      </span>
    </>
  );
}
