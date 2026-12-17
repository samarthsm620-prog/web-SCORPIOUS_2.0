/** Header and footer lockup: the team mark beside the wordmark. */
export function BrandLockup() {
  return (
    <>
      <img className="brand-mark" src="/brand/mark.svg" alt="" width="36" height="36" />
      <img className="brand-wordmark" src="/brand/wordmark.svg" alt="SCORPIOUS 2.0" width="163" height="13" />
    </>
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
