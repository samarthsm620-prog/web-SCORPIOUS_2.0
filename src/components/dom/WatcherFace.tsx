import { useEffect, useRef, useState } from 'react';

type Mood = 'happy' | 'neutral' | 'sad';

const MOUTHS: Record<Mood, string> = {
  happy: 'M31 50 Q40 59 49 50',
  neutral: 'M34 53 H46',
  sad: 'M31 57 L36 52 H44 L49 57',
};

// How long the pointer can be away before the face comes back.
const REFORM_MS = 900;

const IDLE_MS = 6000;

/**
 * A face that watches the pointer: happy when it is close or over something clickable,
 * sad when it is far away, gone or idle. Point at it (or tap it) and it turns shy,
 * dissolves and leaves a project submission button. Tracking goes through refs, so
 * pointer movement never re-renders React.
 */
export default function WatcherFace({ onSubmit }: { onSubmit: () => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const reformTimer = useRef(0);
  const faceRef = useRef<SVGSVGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const mouthRef = useRef<SVGPathElement>(null);

  const reveal = () => {
    window.clearTimeout(reformTimer.current);
    setOpen(true);
  };

  const reform = () => {
    window.clearTimeout(reformTimer.current);
    reformTimer.current = window.setTimeout(() => setOpen(false), REFORM_MS);
  };

  // Touch has no hover, so a tap elsewhere or Escape brings the face back.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(reformTimer.current), []);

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
      const reach = Math.min(1, distance / 160) * 3;
      const scale = distance ? reach / distance : 0;
      eyesRef.current?.setAttribute('transform', `translate(${dx * scale} ${dy * scale})`);

      const span = Math.hypot(window.innerWidth, window.innerHeight);
      if (overControl || distance < span * 0.3) setMood('happy');
      else setMood(distance > span * 0.65 ? 'sad' : 'neutral');
    };

    const rest = () => {
      eyesRef.current?.setAttribute('transform', 'translate(0 2.5)');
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
    <div
      ref={rootRef}
      className={`watcher${open ? ' is-open' : ''}`}
      onPointerEnter={(event) => event.pointerType === 'mouse' && reveal()}
      onPointerLeave={(event) => event.pointerType === 'mouse' && reform()}
    >
      <div className="watcher__character" onClick={reveal} aria-hidden="true">
        <svg ref={faceRef} className="watcher-face" viewBox="0 0 80 80" data-mood="neutral">
          <path className="watcher-face__mast" d="M40 12 V4" />
          <rect className="watcher-face__beacon" x="36.5" y="1" width="7" height="5" rx="1" />
          <path className="watcher-face__plate" d="M4 32 H12 V54 H4 Z M68 32 H76 V54 H68 Z" />
          <path className="watcher-face__shell" d="M22 11 H58 L72 25 V59 L59 74 H21 L8 59 V25 Z" />
          <path className="watcher-face__stripe" d="M29 16.5 H51 M30 69 H36 M44 69 H50" />
          <path className="watcher-face__visor" d="M22 23 H58 L65 31 V55 L57 64 H23 L15 55 V31 Z" />
          <g className="watcher-face__led">
            <g ref={eyesRef}>
              <g className="watcher-face__eyes watcher-face__eyes--neutral">
                <rect x="24.5" y="32" width="8" height="12" rx="2" />
                <rect x="47.5" y="32" width="8" height="12" rx="2" />
              </g>
              <path className="watcher-face__eyes watcher-face__eyes--happy" d="M22 42 L29 33 L36 42 M44 42 L51 33 L58 42" />
              <path className="watcher-face__eyes watcher-face__eyes--sad" d="M23 42 L35 35 M45 35 L57 42" />
            </g>
            <path className="watcher-face__shy-eyes" d="M24 33 L34 38 L24 43 M56 33 L46 38 L56 43" />
            <path ref={mouthRef} className="watcher-face__mouth" d={MOUTHS.neutral} />
            <path className="watcher-face__shy-mouth" d="M32 54 L36 50 L40 54 L44 50 L48 54" />
          </g>
          <path className="watcher-face__blush" d="M19 53 l4 -6 M24 53 l4 -6 M52 53 l4 -6 M57 53 l4 -6" />
        </svg>
      </div>
      <span className="watcher__sparkles" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => <i key={index} />)}
      </span>
      <button className="watcher__submit" type="button" onClick={onSubmit} onFocus={reveal} onBlur={reform}>
        SUBMIT PROJECT <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}
