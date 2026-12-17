import { useEffect, type CSSProperties, type MutableRefObject } from 'react';
import { DRONE_CALLOUTS } from '../../data/droneCallouts';

interface DroneCalloutOverlayProps {
  layerRef: MutableRefObject<HTMLDivElement | null>;
  progressRef: MutableRefObject<number>;
  xrayRef: MutableRefObject<boolean>;
  mobile: boolean;
}

export default function DroneCalloutOverlay({
  layerRef,
  progressRef,
  xrayRef,
  mobile,
}: DroneCalloutOverlayProps) {
  useEffect(() => {
    let timer = 0;
    const sync = () => {
      const active = progressRef.current >= 0.38 || xrayRef.current;
      const layer = layerRef.current;
      layer?.classList.toggle('is-active', active);
      layer?.querySelectorAll<HTMLElement>('.drone-callout').forEach((node) => {
        node.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      timer = window.setTimeout(sync, 80);
    };

    sync();
    return () => window.clearTimeout(timer);
  }, [layerRef, progressRef, xrayRef]);

  return (
    <div
      ref={layerRef}
      className={`drone-callout-layer${mobile ? ' drone-callout-layer--mobile' : ' drone-callout-layer--desktop'}`}
      role="group"
      aria-label="Exploded-view part callouts"
    >
      {DRONE_CALLOUTS.map((callout) => (
        <div
          className={`drone-callout drone-callout--${callout.lane}`}
          style={{
            '--lane-top': callout.laneTop,
            '--anchor-x': `${callout.fallbackAnchor[0]}%`,
            '--anchor-y': `${callout.fallbackAnchor[1]}%`,
          } as CSSProperties}
          role="note"
          aria-hidden="true"
          data-callout-index={callout.index}
          key={callout.index}
        >
          <span className="drone-callout__anchor" aria-hidden="true" />
          <span className="drone-callout__leader" aria-hidden="true" />
          <span className="drone-callout__badge">
            <span className="drone-callout__tag">{callout.index} · {callout.material}</span>
            <strong>{callout.title}</strong>
            <small>{callout.detail}</small>
          </span>
        </div>
      ))}
    </div>
  );
}
