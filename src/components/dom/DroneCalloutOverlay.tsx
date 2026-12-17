import type { MutableRefObject } from 'react';
import { DRONE_CALLOUTS } from '../../data/droneCallouts';

interface DroneCalloutOverlayProps {
  layerRef: MutableRefObject<HTMLDivElement | null>;
  mobile: boolean;
}

/** The canvas updates anchors, safe-lane positions, visibility, and leaders every frame. */
export default function DroneCalloutOverlay({ layerRef, mobile }: DroneCalloutOverlayProps) {
  return (
    <div
      ref={layerRef}
      className={`drone-callout-layer${mobile ? ' drone-callout-layer--mobile' : ' drone-callout-layer--desktop'}`}
      role="group"
      aria-label="Exploded-view part callouts"
      aria-hidden="true"
    >
      <svg className="drone-callout-wires" aria-hidden="true" focusable="false">
        {DRONE_CALLOUTS.map((callout) => (
          <path
            key={callout.index}
            data-callout-wire={callout.index}
            className="drone-callout-wire"
          />
        ))}
      </svg>
      {DRONE_CALLOUTS.map((callout) => (
        <div
          className={`drone-callout drone-callout--${callout.lane}`}
          role="note"
          aria-hidden="true"
          data-callout-index={callout.index}
          key={callout.index}
        >
          <span className="drone-callout__anchor" aria-hidden="true" />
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
