import { useEffect, useRef, useState } from 'react';

type Mood = 'happy' | 'neutral' | 'sad';

const MOUTHS: Record<Mood, string> = {
  happy: 'M32 52 Q40 63 48 52 Z',
  neutral: 'M34 53 Q40 58 46 53',
  sad: 'M33 58 Q40 50 47 58',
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
          <defs>
            <radialGradient id="watcher-skin" cx="35%" cy="28%" r="80%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#dffbff" />
              <stop offset="100%" stopColor="#9fdcf0" />
            </radialGradient>
          </defs>
          <path className="watcher-face__antenna" d="M40 15 Q38 8 44 6" />
          <circle className="watcher-face__bulb" cx="46" cy="6" r="4" />
          <ellipse className="watcher-face__ear" cx="9" cy="45" rx="5" ry="9" />
          <ellipse className="watcher-face__ear" cx="71" cy="45" rx="5" ry="9" />
          <rect x="10" y="14" width="60" height="58" rx="28" fill="url(#watcher-skin)" />
          <ellipse className="watcher-face__blush" cx="20" cy="51" rx="7" ry="4" />
          <ellipse className="watcher-face__blush" cx="60" cy="51" rx="7" ry="4" />
          <g ref={eyesRef}>
            <g className="watcher-face__eyes">
              {[28, 52].map((cx) => (
                <g key={cx}>
                  <ellipse cx={cx} cy="40" rx="7" ry="8.5" fill="#14202b" />
                  <circle cx={cx + 2.5} cy="36.5" r="2.8" fill="#fff" />
                  <circle cx={cx - 2.5} cy="44" r="1.3" fill="#fff" />
                </g>
              ))}
            </g>
          </g>
          <path className="watcher-face__shy-eyes" d="M22 42 Q28 34 34 42 M46 42 Q52 34 58 42" />
          <path className="watcher-face__tear" d="M22 49 q-4 6 0 8 q4 -2 0 -8" />
          <path ref={mouthRef} className="watcher-face__mouth" d={MOUTHS.neutral} />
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
