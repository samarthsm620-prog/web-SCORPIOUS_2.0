import { useState } from 'react';
import { subsystems } from '../../data/subsystems';

/** Plain DOM controls, so they keep working when the 3D scene is unavailable. */
export default function XrayHud({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = subsystems.find((item) => item.id === selectedId);

  return (
    <div className="xray-hud">
      <button className="xray-hud__toggle" type="button" aria-pressed={enabled} onClick={onToggle}>
        {enabled ? 'X-RAY ON' : 'X-RAY OFF'}
      </button>
      {enabled && (
        <>
          <div className="xray-hud__pins" role="group" aria-label="Subsystem pins">
            {subsystems.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={item.id === selectedId}
                aria-label={item.name}
                onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}
              >
                + {item.pin}
              </button>
            ))}
          </div>
          <div aria-live="polite" style={{ width: '100%' }}>
            {selected && (
              <div className="xray-hud__card">
                <h3>{selected.name}</h3>
                <p>{selected.description}</p>
                <small>
                  Named hardware: {selected.namedHardware.join(', ') || 'not publicly confirmed'}. Illustrative model.
                </small>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
