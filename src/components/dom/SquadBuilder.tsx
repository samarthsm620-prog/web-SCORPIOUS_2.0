import { toPng } from 'html-to-image';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { resourceRequestOptions, trackNames } from '../../data/tracks';
import {
  createPitchMailtoUrl,
  createPitchShareUrl,
  emptyPitchState,
  loadPitchState,
  parseSharedPitch,
  preparePitch,
  savePitchState,
  validatePitch,
  type PitchDraft,
  type PitchState,
} from '../../lib/pitch';

export interface SquadBuilderProps {
  open: boolean;
  onClose: () => void;
}

const steps = ['Track', 'Project', 'Resources', 'Review'] as const;

function initialPitchState(): PitchState {
  if (typeof window === 'undefined') return emptyPitchState();
  try {
    const saved = loadPitchState(window.localStorage);
    const shared = parseSharedPitch(window.location.search);
    if (shared && validatePitch(shared).length === 0) {
      return { ...saved, draft: shared, preparation: null };
    }
    return saved;
  } catch {
    return emptyPitchState();
  }
}

function resourceList(draft: PitchDraft): string[] {
  return [...draft.resourceRequests, ...(draft.customResourceRequest ? [draft.customResourceRequest] : [])];
}

export default function SquadBuilder({ open, onClose }: SquadBuilderProps) {
  const [pitchState, setPitchState] = useState<PitchState>(initialPitchState);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const draft = pitchState.draft;
  const displayedResources = useMemo(() => resourceList(draft), [draft]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') savePitchState(window.localStorage, pitchState);
    } catch {
      // The terminal action reports persistence failure; editing remains usable in-memory.
    }
  }, [pitchState]);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      previousFocus?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const updateDraft = (patch: Partial<PitchDraft>) => {
    setPitchState((current) => ({
      ...current,
      draft: { ...current.draft, ...patch },
      preparation: null,
    }));
    setErrors([]);
    setNotice('');
    setDownloadError('');
  };

  const errorsForStep = (allErrors: string[]) => {
    if (step === 0) return allErrors.filter((error) => error === 'Choose a track.');
    if (step === 1) return allErrors.filter((error) => error !== 'Choose a track.');
    return allErrors;
  };

  const continueStep = () => {
    const currentErrors = errorsForStep(validatePitch(draft));
    if (currentErrors.length) {
      setErrors(currentErrors);
      return;
    }
    setErrors([]);
    setStep((current) => Math.min(current + 1, steps.length - 1));
    setNotice('');
  };

  const goBack = () => {
    setErrors([]);
    setNotice('');
    setStep((current) => Math.max(current - 1, 0));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < steps.length - 1) {
      continueStep();
      return;
    }
    const currentErrors = validatePitch(draft);
    if (currentErrors.length) {
      setErrors(currentErrors);
      setStep(currentErrors.some((error) => error === 'Choose a track.') ? 0 : 1);
      return;
    }
    try {
      const mailto = createPitchMailtoUrl(draft);
      const prepared = preparePitch(window.localStorage, draft);
      setPitchState(prepared);
      setNotice('Your pitch is saved on this device and a draft is opening in your mail app. Review it and send it there; SCORPIOUS_2.0 has not received it until you send.');
      window.location.href = mailto;
    } catch {
      setNotice('The pitch could not be prepared or saved on this device. Check browser storage settings and try again.');
    }
  };

  const copyShareLink = async () => {
    try {
      const url = createPitchShareUrl(draft, window.location.href);
      await navigator.clipboard.writeText(url);
      setNotice('Share link copied. It contains the pitch details, not a name or contact information.');
    } catch {
      setNotice('Could not copy the share link. Check clipboard permissions and try again.');
    }
  };

  const downloadPitchCard = async () => {
    if (!cardRef.current) return;
    setDownloadError('');
    try {
      const image = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement('a');
      const safeTitle = draft.title.toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '') || 'project-pitch';
      link.download = `${safeTitle}-pitch-card.png`;
      link.href = image;
      link.click();
    } catch {
      setDownloadError('The pitch card image could not be created. You can still copy the share link.');
    }
  };

  const handleDialogKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ));
    if (!focusable.length) {
      event.preventDefault();
      dialogRef.current.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const titleError = errors.find((error) => error.includes('project title'));
  const problemError = errors.find((error) => error.includes('problem'));
  const trackError = errors.find((error) => error === 'Choose a track.');

  return (
    <div
      className="squad-builder__backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        className="squad-builder"
        role="dialog"
        aria-modal="true"
        aria-labelledby="squad-builder-title"
        aria-describedby="squad-builder-description"
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
      >
        <header className="squad-builder__header">
          <div>
            <p className="squad-builder__eyebrow">SCORPIOUS_2.0 / PROJECT INTAKE</p>
            <h2 id="squad-builder-title" className="squad-builder__title">Build your squad</h2>
            <p id="squad-builder-description" className="squad-builder__description">Bring the problem. We’ll help shape the build.</p>
          </div>
          <button className="squad-builder__close" type="button" aria-label="Close Squad Builder" onClick={onClose}>×</button>
        </header>

        <div className="squad-builder__progress-wrap">
          <div className="squad-builder__progress-label">
            <span>STEP {String(step + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
            <span>{steps[step]}</span>
          </div>
          <div
            className="squad-builder__progress-track"
            role="progressbar"
            aria-label="Squad Builder progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
            aria-valuetext={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
          >
            <span className="squad-builder__progress-fill" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <ol className="squad-builder__step-list" aria-label="Steps">
            {steps.map((stepName, index) => (
              <li key={stepName} aria-current={index === step ? 'step' : undefined} className={index === step ? 'is-current' : undefined}>
                <span>{String(index + 1).padStart(2, '0')}</span> {stepName}
              </li>
            ))}
          </ol>
        </div>

        <form className="squad-builder__form" onSubmit={handleSubmit} noValidate>
          {errors.length > 0 && (
            <div className="squad-builder__errors" role="alert" aria-live="assertive">
              <p>Please fix the following before continuing:</p>
              <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          )}

          {step === 0 && (
            <fieldset className="squad-builder__fieldset">
              <legend className="squad-builder__section-title">Choose a track</legend>
              <p className="squad-builder__helper">Pick the area closest to your project. We can refine the boundaries as a squad.</p>
              {trackError && <p id="squad-builder-track-error" className="squad-builder__field-error">{trackError}</p>}
              <div className="squad-builder__tracks">
                {trackNames.map((track) => (
                  <label className={`squad-builder__track${draft.track === track ? ' is-selected' : ''}`} key={track}>
                    <input
                      type="radio"
                      name="track"
                      value={track}
                      checked={draft.track === track}
                      onChange={() => updateDraft({ track })}
                      aria-invalid={Boolean(trackError)}
                      aria-describedby={trackError ? 'squad-builder-track-error' : undefined}
                    />
                    <span>{track}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {step === 1 && (
            <fieldset className="squad-builder__fieldset">
              <legend className="squad-builder__section-title">Describe the project</legend>
              <label className="squad-builder__field" htmlFor="squad-builder-title-input">
                <span>Short project title <span aria-hidden="true">*</span></span>
                <input
                  id="squad-builder-title-input"
                  name="title"
                  type="text"
                  autoComplete="off"
                  maxLength={100}
                  value={draft.title}
                  onChange={(event) => updateDraft({ title: event.target.value })}
                  aria-required="true"
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={titleError ? 'squad-builder-title-error' : 'squad-builder-title-hint'}
                />
                <small id="squad-builder-title-hint">4–100 characters</small>
                {titleError && <small id="squad-builder-title-error" className="squad-builder__field-error">{titleError}</small>}
              </label>
              <label className="squad-builder__field" htmlFor="squad-builder-problem-input">
                <span>What problem do you want to solve? <span aria-hidden="true">*</span></span>
                <textarea
                  id="squad-builder-problem-input"
                  name="problem"
                  rows={5}
                  maxLength={800}
                  value={draft.problem}
                  onChange={(event) => updateDraft({ problem: event.target.value })}
                  aria-required="true"
                  aria-invalid={Boolean(problemError)}
                  aria-describedby={problemError ? 'squad-builder-problem-error' : 'squad-builder-problem-hint'}
                />
                <small id="squad-builder-problem-hint">At least 24 characters; up to 800.</small>
                {problemError && <small id="squad-builder-problem-error" className="squad-builder__field-error">{problemError}</small>}
              </label>
              <label className="squad-builder__field" htmlFor="squad-builder-lead-name">
                <span>Lead name <span className="squad-builder__optional">(optional)</span></span>
                <input
                  id="squad-builder-lead-name"
                  name="leadName"
                  type="text"
                  autoComplete="name"
                  maxLength={60}
                  value={draft.leadName}
                  onChange={(event) => updateDraft({ leadName: event.target.value })}
                />
              </label>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="squad-builder__fieldset">
              <legend className="squad-builder__section-title">What could help you build?</legend>
              <p className="squad-builder__helper">Choose any hardware or compute resources you may need. This is optional.</p>
              <div className="squad-builder__resources">
                {resourceRequestOptions.map((resource) => (
                  <label className="squad-builder__resource" key={resource}>
                    <input
                      type="checkbox"
                      checked={draft.resourceRequests.includes(resource)}
                      onChange={(event) => {
                        const resourceRequests = event.target.checked
                          ? [...draft.resourceRequests, resource]
                          : draft.resourceRequests.filter((item) => item !== resource);
                        updateDraft({ resourceRequests });
                      }}
                    />
                    <span>{resource}</span>
                  </label>
                ))}
              </div>
              <label className="squad-builder__field" htmlFor="squad-builder-custom-resource">
                <span>Something else <span className="squad-builder__optional">(optional)</span></span>
                <input
                  id="squad-builder-custom-resource"
                  name="customResourceRequest"
                  type="text"
                  maxLength={120}
                  value={draft.customResourceRequest}
                  onChange={(event) => updateDraft({ customResourceRequest: event.target.value })}
                  aria-describedby="squad-builder-custom-resource-hint"
                />
                <small id="squad-builder-custom-resource-hint">Add one other hardware or compute request, up to 120 characters.</small>
              </label>
            </fieldset>
          )}

          {step === 3 && (
            <div className="squad-builder__review">
              <div className="squad-builder__review-heading">
                <div>
                  <p className="squad-builder__eyebrow">REVIEW / READY TO PREPARE</p>
                  <h3 className="squad-builder__section-title">Your pitch card</h3>
                </div>
                <div className="squad-builder__card-actions">
                  <button className="squad-builder__secondary-button" type="button" onClick={copyShareLink}>Copy share link</button>
                  <button className="squad-builder__secondary-button" type="button" onClick={downloadPitchCard}>Download pitch card</button>
                </div>
              </div>
              <article className="squad-builder__pitch-card" id="pitch-card" ref={cardRef} aria-label="Pitch card preview">
                <p className="squad-builder__eyebrow">SCORPIOUS_2.0 / PROJECT PITCH</p>
                <h4>{draft.title}</h4>
                <p className="squad-builder__track-tag">{draft.track}</p>
                <div className="squad-builder__card-block">
                  <h5>Problem</h5>
                  <p>{draft.problem}</p>
                </div>
                <div className="squad-builder__card-block">
                  <h5>Requested hardware / compute</h5>
                  {displayedResources.length ? (
                    <ul>{displayedResources.map((resource) => <li key={resource}>{resource}</li>)}</ul>
                  ) : <p>No specific resources requested.</p>}
                </div>
              </article>
              {downloadError && <p className="squad-builder__field-error" role="alert">{downloadError}</p>}
              <p className="squad-builder__mail-note">The final action opens a prefilled email draft for you to review and send. SCORPIOUS_2.0 has not received it until you send.</p>
              {notice && <p className="squad-builder__notice" role="status" aria-live="polite">{notice}</p>}
            </div>
          )}

          <footer className="squad-builder__footer">
            <button className="squad-builder__secondary-button" type="button" onClick={goBack} disabled={step === 0}>Back</button>
            {step < steps.length - 1 ? (
              <button className="squad-builder__primary-button" type="submit">Continue</button>
            ) : (
              <button className="squad-builder__primary-button" type="submit">Prepare email draft</button>
            )}
          </footer>
        </form>
        {step !== 3 && notice && <p className="squad-builder__notice" role="status" aria-live="polite">{notice}</p>}
      </div>
    </div>
  );
}
