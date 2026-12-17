import { useEffect, useRef } from 'react';

type Mood = 'happy' | 'neutral' | 'sad';

const MOUTHS: Record<Mood, string> = {
  happy: 'M19 39 Q28 48 37 39',
  neutral: 'M20 41 L36 41',
  sad: 'M19 45 Q28 36 37 45',
};

const IDLE_MS = 6000;

/**
 * Decorative face that watches the pointer: happy when it is close or over something
 * clickable, sad when it is far away, gone or idle. Updates the SVG through refs, so
 * pointer movement never re-renders React.
 */
export default function WatcherFace() {
  const faceRef = useRef<SVGSVGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const mouthRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let frame = 0;
    let idle = 0;
    let x = 0;
    let y = 0;
    let overControl = false;

    const setMood = (mood: Mood) => {
      const face = faceRef.current;
      if (!face || face.dataset.mood === mood) return;
      face.dataset.mood = mood;
      mouthRef.current?.setAttribute('d', MOUTHS[mood]);
    };

    const update = () => {
      frame = 0;
      const face = faceRef.current;
      if (!face) return;
      const box = face.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy);
      const reach = Math.min(1, distance / 160) * 3.5;
      const scale = distance ? reach / distance : 0;
      eyesRef.current?.setAttribute('transform', `translate(${dx * scale} ${dy * scale})`);

      const span = Math.hypot(window.innerWidth, window.innerHeight);
      if (overControl || distance < span * 0.3) setMood('happy');
      else setMood(distance > span * 0.65 ? 'sad' : 'neutral');
    };

    const rest = () => {
      eyesRef.current?.setAttribute('transform', 'translate(0 2)');
      setMood('sad');
    };

    const onPointer = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      overControl = event.target instanceof Element && event.target.closest('a, button') !== null;
      window.clearTimeout(idle);
      idle = window.setTimeout(rest, IDLE_MS);
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    // A null relatedTarget means the mouse left the window. Lifting a finger does not count.
    const onOut = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.relatedTarget) return;
      window.cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(idle);
      rest();
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('pointerout', onOut);
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerout', onOut);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idle);
    };
  }, []);

  return (
    <svg ref={faceRef} className="watcher-face" viewBox="0 0 56 56" data-mood="neutral" aria-hidden="true">
      <rect className="watcher-face__shell" x="2" y="2" width="52" height="52" rx="14" />
      <circle className="watcher-face__socket" cx="19" cy="23" r="8" />
      <circle className="watcher-face__socket" cx="37" cy="23" r="8" />
      <g ref={eyesRef}>
        <circle className="watcher-face__pupil" cx="19" cy="23" r="3.5" />
        <circle className="watcher-face__pupil" cx="37" cy="23" r="3.5" />
      </g>
      <path ref={mouthRef} className="watcher-face__mouth" d={MOUTHS.neutral} />
    </svg>
  );
}
