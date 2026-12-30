"use client";

import { useEffect } from "react";

const RISE = [{ opacity: 0, transform: "translateY(48px)" }, { opacity: 1, transform: "none" }];
const TIMING: KeyframeAnimationOptions = {
  duration: 1000,
  easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  fill: "backwards",
};
// Blocks that arrive together follow each other by this much.
const STAGGER_MS = 90;

// Fades every `[data-rise]` element below the first screen up into place as it
// scrolls into view. `data-rise="each"` does it to the element's children, one
// after another. The content is there without it, so nothing is hidden if this
// never runs. Renders nothing.
export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const blocks = [...document.querySelectorAll<HTMLElement>("[data-rise]")]
      .flatMap((el) => (el.dataset.rise === "each" ? [...el.children] : [el]))
      .filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    const waiting = new Map(blocks.map((el) => {
      const rise = el.animate(RISE, TIMING);
      rise.pause(); // holds the first frame, out of sight, until it's reached
      return [el, rise] as const;
    }));

    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, i) => {
        io.unobserve(e.target);
        const rise = waiting.get(e.target);
        rise?.effect?.updateTiming({ delay: i * STAGGER_MS });
        rise?.play();
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    blocks.forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
      waiting.forEach((rise) => rise.cancel());
    };
  }, []);

  return null;
}
