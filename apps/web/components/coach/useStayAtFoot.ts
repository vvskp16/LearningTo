"use client";
import { useEffect } from "react";

/**
 * A learner resting on the open problem stays on it when the window changes size. The page scrolls, so without
 * this a shorter or narrower window reflows the talk and leaves the choices behind the input.
 */
export function useStayAtFoot(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const gap = () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    let atFoot = gap() < 24;
    let size = `${window.innerWidth}x${window.innerHeight}`;
    let resizedAt = -Infinity;
    const stay = () => { if (atFoot) window.scrollTo({ top: document.documentElement.scrollHeight }); };
    const scrolled = () => {
      // A resize can fire a scroll first; only a scroll at an unchanged size says where the learner wants to be.
      if (size === `${window.innerWidth}x${window.innerHeight}`) atFoot = gap() < 24;
    };
    const resized = () => {
      size = `${window.innerWidth}x${window.innerHeight}`;
      resizedAt = performance.now();
      stay();
    };
    // Help moves between the side column and the talk a moment after the window changes; follow that too, but not
    // a new reply, whose place the conversation chooses for itself.
    const observer = new ResizeObserver(() => { if (performance.now() - resizedAt < 1000) stay(); });
    const talk = document.querySelector(".coach-talk");
    if (talk) observer.observe(talk);
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("resize", resized);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("resize", resized);
    };
  }, [active]);
}
