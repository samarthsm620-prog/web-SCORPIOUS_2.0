const TARGETS = '.section-heading, .track-tile, .build-card, .lead-section__main, .pipeline-panel__body';

/** Slides sections in as they scroll into view. Returns a cleanup function. */
export function revealOnScroll(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    return () => {};
  }
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  nodes.forEach((node) => {
    node.classList.add('reveal');
    observer.observe(node);
  });
  return () => {
    observer.disconnect();
    nodes.forEach((node) => node.classList.remove('reveal', 'is-visible'));
  };
}
