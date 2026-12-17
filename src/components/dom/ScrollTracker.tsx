import { useEffect, useRef } from 'react';

const pad = (value: number) => String(Math.max(0, Math.round(value))).padStart(4, '0');

/** Cursor coordinates and scroll depth. Writes text directly, so it never re-renders React. */
export default function ScrollTracker() {
  const node = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    let x = 0;
    let y = 0;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const depth = range > 0 ? (window.scrollY / range) * 100 : 0;
      if (node.current) node.current.textContent = `X ${pad(x)}  Y ${pad(y)}  SCR ${String(Math.round(depth)).padStart(3, '0')}%`;
    };
    const schedule = () => { frame ||= requestAnimationFrame(draw); };
    const move = (event: PointerEvent) => { x = event.clientX; y = event.clientY; schedule(); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    draw();
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <output className="tracker" ref={node} aria-hidden="true" />;
}
