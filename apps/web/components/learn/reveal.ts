/**
 * Move focus to feedback and scroll just enough to show it, so on a phone the verdict lands where the
 * learner is looking instead of below the fold. Smooth unless the learner prefers reduced motion.
 */
export function reveal(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  // The exercise surface renders its content a frame later; measure once the layout has settled.
  afterLayout(() => {
    if (!el.isConnected) return;
    const margin = 16;
    const { top, bottom } = el.getBoundingClientRect();
    const view = window.innerHeight;
    // Already fully in view: leave the page where it is.
    if (top >= margin && bottom <= view - margin) return;
    // Bring the bottom into view, but never push the top (the verdict) off the screen.
    const dy = top < margin ? top - margin : Math.min(bottom - (view - margin), top - margin);
    window.scrollBy({ top: dy, behavior: reducedMotion() ? "auto" : "smooth" });
  });
}

/** Run after the next two frames, once React and the exercise surface have laid out. */
export function afterLayout(run: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(run));
}

export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
