import { useEffect, useRef, useState, type PointerEvent } from 'react';

const CRUISE_SPEED = 280;
const INSPECTION_SPEED = 48;

export default function SpeedCarSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const laneRef = useRef<HTMLDivElement | null>(null);
  const carRef = useRef<SVGSVGElement | null>(null);
  const activePointers = useRef(new Set<number>());
  const hoverRef = useRef(false);
  const latchedRef = useRef(false);
  const [slowMode, setSlowMode] = useState(false);
  const [latched, setLatched] = useState(false);
  const [speed, setSpeed] = useState(CRUISE_SPEED);

  const refreshSlowMode = () => {
    const next = activePointers.current.size > 0 || hoverRef.current || latchedRef.current;
    setSlowMode(next);
  };

  const onPointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') {
      hoverRef.current = true;
      refreshSlowMode();
    }
  };

  const onPointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') {
      hoverRef.current = false;
      refreshSlowMode();
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== undefined && event.button !== 0) return;
    activePointers.current.add(event.pointerId);
    refreshSlowMode();
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    activePointers.current.delete(event.pointerId);
    refreshSlowMode();
  };

  const toggleLatch = () => {
    latchedRef.current = !latchedRef.current;
    setLatched(latchedRef.current);
    refreshSlowMode();
  };

  useEffect(() => {
    const releasePointer = (event: globalThis.PointerEvent) => {
      activePointers.current.delete(event.pointerId);
      const bounds = sectionRef.current?.getBoundingClientRect();
      if (event.pointerType === 'mouse' && bounds) {
        hoverRef.current = event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      }
      setSlowMode(activePointers.current.size > 0 || hoverRef.current || latchedRef.current);
    };
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    return () => {
      window.removeEventListener('pointerup', releasePointer, true);
      window.removeEventListener('pointercancel', releasePointer, true);
    };
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const lane = laneRef.current;
    const car = carRef.current;
    if (!section || !lane || !car) return undefined;

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = reducedQuery.matches;
    let visible = false;
    let frame = 0;
    let previous = 0;
    let lastTelemetry = 0;
    let currentSpeed = reduced ? 0 : CRUISE_SPEED;
    let position = -car.getBoundingClientRect().width;

    const tick = (time: number) => {
      if (!visible || reduced) {
        frame = 0;
        previous = 0;
        return;
      }
      const elapsed = previous ? Math.min(48, time - previous) : 16;
      previous = time;
      const target = (activePointers.current.size > 0 || hoverRef.current || latchedRef.current)
        ? INSPECTION_SPEED
        : CRUISE_SPEED;
      currentSpeed += (target - currentSpeed) * (1 - Math.exp(-elapsed / 520));
      const laneWidth = lane.clientWidth;
      const carWidth = car.getBoundingClientRect().width;
      position += currentSpeed * (elapsed / 1000) * 2.1;
      if (position > laneWidth + carWidth) position = -carWidth;
      car.style.transform = `translate3d(${position}px, -50%, 0)`;
      car.style.setProperty('--wheel-cycle', `${Math.max(0.35, 8 - currentSpeed / 42)}s`);
      car.style.filter = `blur(${Math.min(1.15, currentSpeed / 360)}px)`;
      if (time - lastTelemetry > 240) {
        setSpeed(Math.round(currentSpeed));
        lastTelemetry = time;
      }
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame || reduced) return;
      previous = 0;
      frame = window.requestAnimationFrame(tick);
    };
    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    const observer = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          if (visible) start();
          else stop();
        }, { rootMargin: '120px 0px' });
    if (observer) observer.observe(section);
    else {
      visible = true;
      start();
    }

    const onMotionChange = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      if (reduced) {
        stop();
        currentSpeed = 0;
        setSpeed(0);
        car.style.transform = `translate3d(${Math.max(0, (lane.clientWidth - car.getBoundingClientRect().width) / 2)}px, -50%, 0)`;
      } else if (visible) {
        start();
      }
    };
    reducedQuery.addEventListener('change', onMotionChange);

    if (reduced) {
      setSpeed(0);
      car.style.transform = `translate3d(${Math.max(0, (lane.clientWidth - car.getBoundingClientRect().width) / 2)}px, -50%, 0)`;
    }

    return () => {
      stop();
      observer?.disconnect();
      reducedQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <section
      className={`speed-band${slowMode ? ' is-inspecting' : ''}`}
      id="speed-lab"
      aria-labelledby="speed-band-heading"
      ref={sectionRef}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="speed-band__header section-shell">
        <div>
          <div className="eyebrow"><span>TRACK / RESPONSE TEST</span><span>DRAG OR HOLD TO INSPECT</span></div>
          <h2 id="speed-band-heading">Speed is a <em>control.</em></h2>
        </div>
        <div className="speed-band__telemetry" aria-live="polite">
          <span className="micro-label">{slowMode ? 'INSPECTION MODE' : 'TRACK SPEED'}</span>
          <strong>{speed}<small> KM/H</small></strong>
        </div>
      </div>
      <div className="speed-band__lane" ref={laneRef} aria-hidden="true">
        <div className="speed-band__track-line" />
        <svg ref={carRef} className="speed-band__car" viewBox="0 0 720 230" role="presentation">
          <defs>
            <linearGradient id="car-steel" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#eef2f4" />
              <stop offset=".38" stopColor="#6e7a82" />
              <stop offset=".78" stopColor="#303a40" />
              <stop offset="1" stopColor="#c4cbd0" />
            </linearGradient>
            <linearGradient id="car-glass" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#283239" />
              <stop offset="1" stopColor="#080b0d" />
            </linearGradient>
          </defs>
          <g className="speed-band__streaks" fill="none" stroke="#ff4f00" strokeLinecap="round">
            <path d="M12 119H199" strokeOpacity=".34" strokeWidth="2" />
            <path d="M4 137H128" strokeOpacity=".6" strokeWidth="3" />
            <path d="M43 154H173" strokeOpacity=".24" strokeWidth="1" />
          </g>
          <path d="M93 149 128 132 180 121 231 78Q246 64 272 59L422 55Q452 57 477 75L533 116 623 128Q657 134 672 153L674 169H75Q76 156 93 149Z" fill="#101519" stroke="url(#car-steel)" strokeWidth="4" strokeLinejoin="round" />
          <path d="m234 79 30-23q10-7 26-7h128q20 0 37 13l44 36-178-2Z" fill="url(#car-glass)" stroke="#849098" strokeWidth="2" strokeLinejoin="round" />
          <path d="m322 61-2 34M432 62l29 36M211 105l317 3" fill="none" stroke="#8d989e" strokeOpacity=".55" strokeWidth="2" />
          <path d="M83 153 164 142l43 6 64 5 169-2 59-10 126 6" fill="none" stroke="#ff4f00" strokeWidth="4" strokeLinecap="round" />
          <path d="m78 155-24 8 10 9 35-1M668 151l22 3 5 10-23 5" fill="#aab5bb" stroke="#d9dfe2" strokeWidth="2" />
          <path d="m596 139 47 7" stroke="#ff4f00" strokeWidth="3" />
          <g className="speed-band__wheel" transform="translate(225 165)">
            <circle r="43" fill="#080a0c" stroke="#8f9aa1" strokeWidth="4" />
            <circle r="25" fill="#20282d" stroke="#c1c9cd" strokeWidth="3" />
            <circle r="7" fill="#ff4f00" />
            <path d="M0-22V-7M19-11 6-3M19 11 6 3M0 22V7M-19 11-6 3M-19-11-6-3" fill="none" stroke="#9ca7ad" strokeWidth="3" />
          </g>
          <g className="speed-band__wheel" transform="translate(535 165)">
            <circle r="43" fill="#080a0c" stroke="#8f9aa1" strokeWidth="4" />
            <circle r="25" fill="#20282d" stroke="#c1c9cd" strokeWidth="3" />
            <circle r="7" fill="#ff4f00" />
            <path d="M0-22V-7M19-11 6-3M19 11 6 3M0 22V7M-19 11-6 3M-19-11-6-3" fill="none" stroke="#9ca7ad" strokeWidth="3" />
          </g>
          <path d="M176 193h410" stroke="#ff4f00" strokeOpacity=".42" strokeWidth="2" />
        </svg>
      </div>
      <div className="speed-band__footer section-shell">
        <span>HIGH-SPEED PASS / DAMPED RESPONSE / EASE BACK ON RELEASE</span>
        <button type="button" aria-pressed={latched} onClick={toggleLatch}>
          {latched ? 'RESUME SPEED' : 'LOCK INSPECTION'} <span aria-hidden="true">{latched ? '↗' : '↓'}</span>
        </button>
      </div>
    </section>
  );
}
