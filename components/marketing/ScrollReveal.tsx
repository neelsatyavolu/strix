"use client";

import { useEffect } from "react";

// Lifts every `[data-rise]` element below the first screen into place as it
// scrolls into view. The content is there without it, so nothing is hidden if
// this never runs. Renders nothing.
export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.animate(
          [{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }],
          { duration: 700, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      });
    });
    document.querySelectorAll("[data-rise]").forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return null;
}
