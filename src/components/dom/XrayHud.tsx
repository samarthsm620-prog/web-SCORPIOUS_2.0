interface XrayHudProps {
  enabled: boolean;
  onToggle: () => void;
}

/** One persistent control; part names are rendered once by the CAD callout layer. */
export default function XrayHud({ enabled, onToggle }: XrayHudProps) {
  return (
    <div className="xray-hud">
      <button
        className="xray-hud__toggle"
        type="button"
        aria-pressed={enabled}
        aria-label={enabled ? 'Turn X-Ray mode off' : 'Turn X-Ray mode on'}
        onClick={onToggle}
      >
        {enabled ? 'X-RAY ON' : 'X-RAY OFF'}
      </button>
    </div>
  );
}
