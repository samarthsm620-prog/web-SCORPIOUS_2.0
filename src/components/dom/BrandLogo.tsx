import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react';

/** Header and footer lockup: the team mark beside the wordmark. */
export function BrandLockup() {
  return (
    <>
      <img className="brand-mark" src="/brand/mark.svg" alt="" width="36" height="36" />
      <img className="brand-wordmark" src="/brand/wordmark.svg" alt="SCORPIOUS 2.0" width="163" height="13" />
    </>
  );
}

/** A lightly sprung logo link: drag to tilt, release to settle, tap to return home. */
export function BrandHomeLink({ onClick }: { onClick?: () => void }) {
  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const motion = useRef({ pointerId: -1, startX: 0, startY: 0, moved: false, targetX: 0, targetY: 0, currentX: 0, currentY: 0, frame: 0, suppressClickUntil: 0 });

  useEffect(() => () => {
    if (motion.current.frame) window.cancelAnimationFrame(motion.current.frame);
  }, []);

  const animate = () => {
    const state = motion.current;
    if (state.frame) return;
    const tick = () => {
      const element = linkRef.current;
      if (!element) {
        state.frame = 0;
        return;
      }
      state.currentX += (state.targetX - state.currentX) * 0.16;
      state.currentY += (state.targetY - state.currentY) * 0.16;
      element.style.transform = `perspective(680px) rotateX(${state.currentX.toFixed(2)}deg) rotateY(${state.currentY.toFixed(2)}deg)`;
      if (Math.abs(state.targetX - state.currentX) > 0.025 || Math.abs(state.targetY - state.currentY) > 0.025 || state.pointerId !== -1) {
        state.frame = window.requestAnimationFrame(tick);
      } else {
        state.currentX = 0;
        state.currentY = 0;
        state.frame = 0;
      }
    };
    state.frame = window.requestAnimationFrame(tick);
  };

  const onPointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.button !== undefined && event.button !== 0) return;
    const state = motion.current;
    state.pointerId = event.pointerId;
    state.startX = event.clientX;
    state.startY = event.clientY;
    state.moved = false;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    const state = motion.current;
    if (state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (Math.abs(dx) + Math.abs(dy) > 5) state.moved = true;
    if (!state.moved) return;
    state.targetY = Math.max(-18, Math.min(18, dx * 0.16));
    state.targetX = Math.max(-13, Math.min(13, -dy * 0.13));
    animate();
  };

  const onPointerUp = (event: PointerEvent<HTMLAnchorElement>) => {
    const state = motion.current;
    if (state.pointerId !== event.pointerId) return;
    state.pointerId = -1;
    if (state.moved) state.suppressClickUntil = Date.now() + 320;
    state.targetX = 0;
    state.targetY = 0;
    if (state.moved) animate();
  };

  const onClickCapture = (event: MouseEvent<HTMLAnchorElement>) => {
    if (Date.now() < motion.current.suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      motion.current.suppressClickUntil = 0;
    }
  };

  return (
    <a
      ref={linkRef}
      className="brand-lockup brand-lockup--interactive"
      href="#top"
      aria-label="SCORPIOUS 2.0 home"
      onClick={onClick}
      onClickCapture={onClickCapture}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragStart={(event) => event.preventDefault()}
    >
      <BrandLockup />
    </a>
  );
}

const DEPTH = 8;

/** The mark as a slowly turning solid, built from stacked CSS 3D layers. */
export function BrandEmblem() {
  return (
    <div className="brand-emblem">
      <div className="brand-emblem__solid" aria-hidden="true">
        {Array.from({ length: DEPTH }, (_, index) => (
          <img
            key={index}
            src="/brand/mark.svg"
            alt=""
            style={{ transform: `translateZ(${(index - DEPTH + 1) * 2}px)` }}
          />
        ))}
      </div>
      <img className="brand-emblem__tagline" src="/brand/tagline.svg" alt="Precision, purpose, advanced, progress" />
    </div>
  );
}
