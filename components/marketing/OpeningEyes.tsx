"use client";

import { useEffect, useRef, useState } from "react";
import { ScoreEyes } from "@/components/sixteen/stats/ScoreEyes";

/** The two score rings, opening when they scroll into view. */
export default function OpeningEyes({ rw, math, size }: { rw: number; math: number; size: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true); }, { threshold: 0.6 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // A new key replays the rings' opening.
  return <div ref={ref}><ScoreEyes key={String(seen)} rw={rw} math={math} size={size} /></div>;
}
