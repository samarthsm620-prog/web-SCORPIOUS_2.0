import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import type { MutableRefObject } from 'react';
import { verifiedBuilds, type VerifiedBuild } from '../../data/builds';
import { teamProfile } from '../../data/teamProfile';
import SceneErrorBoundary from './SceneErrorBoundary';
import XrayHud from './XrayHud';
const DroneScene = lazy(() => import('../canvas/DroneScene'));

function useSmallViewport(): boolean {
  const [small, setSmall] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)');
    const update = () => setSmall(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return small;
}

function DroneFallback() {
  return <img className="drone-static-fallback" src="/drone-static.svg" alt="" aria-hidden="true" />;
}

gsap.registerPlugin(ScrollTrigger);

const pipelineSteps = [
  {
    index: 0,
    code: '00',
    title: 'IDEATE',
    copy: 'Start with a problem worth solving. Bring a question, a rough sketch, or a system that needs to work better.',
    detail: 'OPEN BRIEF / ANY STUDENT CAN LEAD',
  },
  {
    index: 1,
    code: '01',
    title: 'PROTOTYPE',
    copy: 'Build the smallest useful version. Assemble the right mix of people, tools, sensors, and compute around the problem.',
    detail: 'HARDWARE / SOFTWARE / PEOPLE',
  },
  {
    index: 2,
    code: '02',
    title: 'VALIDATE',
    copy: 'Test it against the constraints. Measure what happened, document what failed, and feed that into the next iteration.',
    detail: 'TEST / MEASURE / ITERATE',
  },
  {
    index: 3,
    code: '03',
    title: 'INTEGRATE',
    copy: 'Bring the parts together as one system, then check how hardware, software, and people hand off to each other.',
    detail: 'SYSTEM / INTERFACES / HANDOFF',
  },
  {
    index: 4,
    code: '04',
    title: 'OPEN-SOURCE',
    copy: 'Leave a trail someone else can build on. Publish the useful parts, share the learning, and keep the door open.',
    detail: 'DOCUMENT / SHARE / REPEAT',
  },
] as const;

interface HeroPipelineProps {
  progressRef: MutableRefObject<number>;
  scanTrigger: number;
  activeStep: number;
  lenisRef: MutableRefObject<Lenis | null>;
  onProgress: (value: number) => void;
  onStepJump: (index: number) => void;
  xray: boolean;
  xrayRef: MutableRefObject<boolean>;
  onToggleXray: () => void;
}

function PipelineSection({ activeStep, lenisRef, onProgress, onStepJump }: Pick<HeroPipelineProps, 'activeStep' | 'lenisRef' | 'onProgress' | 'onStepJump'>) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const panelsRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const panels = panelsRef.current;
    if (!panels) return undefined;

    const trigger = ScrollTrigger.create({
      id: 'scorpious-pipeline',
      trigger: panels,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.42,
      onUpdate: (self) => onProgress(self.progress),
      onRefresh: (self) => onProgress(self.progress),
    });

    return () => trigger.kill();
  }, [onProgress]);

  const jumpTo = (index: number) => {
    onStepJump(index);
    const trigger = ScrollTrigger.getById('scorpious-pipeline');
    if (!trigger) return;
    const target = trigger.start + (trigger.end - trigger.start) * (index / (pipelineSteps.length - 1));
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(target, {
        immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        duration: 0.9,
        easing: (value) => 1 - (1 - value) ** 4,
        lock: true,
      });
    } else {
      window.scrollTo({ top: target, behavior: 'smooth' });
    }
  };

  return (
    <section className="pipeline-section" id="pipeline" ref={sectionRef} aria-labelledby="pipeline-heading">
      <div className="pipeline-intro section-shell">
        <div className="eyebrow"><span>ENGINEERING PIPELINE</span><span>SCROLL / SELECT</span></div>
        <div className="pipeline-heading-row">
          <div>
            <p className="kicker">FROM FIRST QUESTION TO OPEN BUILD</p>
            <h2 id="pipeline-heading">One system.<br /><em>Five deliberate moves.</em></h2>
          </div>
          <p className="section-copy">The assembly opens as the work moves forward. Scroll the sequence or select a step to inspect the system.</p>
        </div>
        <nav className="stepper" aria-label="Engineering pipeline steps">
          {pipelineSteps.map((step) => (
            <button
              className={`stepper__button${activeStep === step.index ? ' is-active' : ''}`}
              type="button"
              key={step.code}
              aria-current={activeStep === step.index ? 'step' : undefined}
              onClick={() => jumpTo(step.index)}
            >
              <span className="stepper__code">{step.code}</span>
              <span className="stepper__label">{step.title}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="pipeline-panels" ref={panelsRef}>
        {pipelineSteps.map((step) => (
          <article className={`pipeline-panel${activeStep === step.index ? ' is-active' : ''}`} key={step.code} aria-labelledby={`pipeline-step-${step.code}`}>
            <div className="pipeline-panel__inner section-shell">
              <div className="pipeline-panel__index">{step.code}<span> / 04</span></div>
              <div className="pipeline-panel__body">
                <p className="kicker">{step.detail}</p>
                <h3 id={`pipeline-step-${step.code}`}>{step.title}<span>.</span></h3>
                <p>{step.copy}</p>
                <div className="pipeline-panel__rule"><span /> <span>SCORPIOUS_2.0 / BUILD WITH INTENT</span></div>
              </div>
              <div className="pipeline-panel__signal" aria-hidden="true">
                <span>{step.code}</span>
                <span className="signal-cross">+</span>
                <span>ASSEMBLY STATE {String(Math.round((step.index / 4) * 100)).padStart(3, '0')}%</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function HeroPipeline({ progressRef, scanTrigger, activeStep, lenisRef, onProgress, onStepJump, xray, xrayRef, onToggleXray }: HeroPipelineProps) {
  const smallViewport = useSmallViewport();

  return (
    <section className="experience" aria-label="SCORPIOUS engineering hero and pipeline">
      <div className="experience__stage" aria-hidden="true">
        {smallViewport ? (
          <DroneFallback />
        ) : (
          <SceneErrorBoundary fallback={<DroneFallback />}>
            <Suspense fallback={<DroneFallback />}>
              <DroneScene progressRef={progressRef} scanTrigger={scanTrigger} xrayRef={xrayRef} />
            </Suspense>
          </SceneErrorBoundary>
        )}
        <div className="stage-readout stage-readout--top"><span>CORE / BLDC-04</span><span>36° 49′ 31.2″ N</span></div>
        <div className="stage-readout stage-readout--bottom"><span>DRONE SYSTEM / EXPLODED VIEW</span><span>SCROLL TO DECONSTRUCT ↓</span></div>
      </div>
      <div className="experience__hud">
        <XrayHud enabled={xray} onToggle={onToggleXray} />
      </div>
      <div className="experience__content">
        <section className="hero-section" id="top" aria-labelledby="hero-heading">
          <div className="hero-section__content section-shell">
            <div className="hero-copy">
              <div className="hero-status"><span className="status-dot" /> BUILD ACCESS / OPEN TO ALL</div>
              <p className="hero-index">SYSTEMS / 00—04 <span>·</span> STUDENT ENGINEERING COLLECTIVE</p>
              <h1 id="hero-heading">Build systems.<br /><em>Lead the work.</em></h1>
              <p className="hero-description">SCORPIOUS_2.0 is an open student engineering collective. Bring a problem, form a squad, and make something real—together.</p>
              <div className="hero-actions">
                <a className="button button--primary" href="#lead-project">PITCH &amp; LEAD <span aria-hidden="true">↗</span></a>
                <a className="button button--ghost" href="#builds">INSPECT REAL BUILDS <span aria-hidden="true">↓</span></a>
              </div>
              <div className="hero-footnote"><span>01 / 04</span><span>IDEATE → PROTOTYPE → VALIDATE → SHARE</span></div>
            </div>
            <div className="hero-corner-note" aria-hidden="true"><span>REAL HARDWARE</span><span>OPEN LEADERSHIP</span><span>SHARED LEARNING</span></div>
          </div>
        </section>
        <PipelineSection activeStep={activeStep} lenisRef={lenisRef} onProgress={onProgress} onStepJump={onStepJump} />
      </div>
    </section>
  );
}

const trackTiles = [
  {
    index: '01',
    title: 'Autonomous robotics & drones',
    accent: 'orange',
    description: 'Flight systems, actuators, sensing, and control loops built around real constraints.',
    evidence: 'MISSION SKYSAFE X-01',
    note: 'Aircraft build reported; testing was pending in the post.',
  },
  {
    index: '02',
    title: 'Edge AI & compute',
    accent: 'cyan',
    description: 'Applied models, practical inference, and data-to-decision workflows.',
    evidence: 'SCORPIOUSv1',
    note: 'YOLO11n · Ultralytics · NVIDIA Tesla T4 (named in the caption).',
  },
  {
    index: '03',
    title: 'Cybersecurity & IoT',
    accent: 'orange',
    description: 'Connected systems, threat modeling, secure device behavior, and reliable telemetry.',
    evidence: 'OPEN TRACK',
    note: 'Cybersecurity and IoT appear in the account profile; no recent post in this audit substantiates a specific build stack.',
  },
  {
    index: '04',
    title: 'Full-stack systems',
    accent: 'cyan',
    description: 'The interfaces and services that make engineering useful to the people using them.',
    evidence: 'BHOOMIKA DENTAL CLINIC',
    note: 'Website project promoted by the team; its implementation stack is not named in the post.',
  },
] as const;

export function TracksSection() {
  return (
    <section className="tracks-section section-shell" aria-labelledby="tracks-heading">
      <div className="section-heading">
        <div>
          <div className="eyebrow"><span>OPEN PROJECT LANES</span><span>01—04</span></div>
          <h2 id="tracks-heading">Different disciplines.<br /><em>One build table.</em></h2>
        </div>
        <p className="section-copy">Start where your curiosity is. Mix software, hardware, and people around the problem instead of a fixed job title.</p>
      </div>
      <div className="track-grid">
        {trackTiles.map((tile) => (
          <article className={`track-tile track-tile--${tile.accent}`} key={tile.index}>
            <div className="track-tile__top"><span>{tile.index} / TRACK</span><span className="track-tile__cross" aria-hidden="true">+</span></div>
            <h3>{tile.title}</h3>
            <p>{tile.description}</p>
            <div className="track-tile__evidence">
              <span className="micro-label">FIELD NOTE</span>
              <strong>{tile.evidence}</strong>
              <span>{tile.note}</span>
            </div>
            <span className="track-tile__corner" aria-hidden="true">SC_2.0</span>
          </article>
        ))}
      </div>
      <p className="evidence-footnote"><span className="status-dot" /> Evidence labels link to the team's public captions. Unnamed stacks are left unnamed.</p>
    </section>
  );
}

function BuildCard({ build, index }: { build: VerifiedBuild; index: number }) {
  const stacks = [
    { label: 'HARDWARE', names: build.namedHardware },
    { label: 'SOFTWARE', names: build.namedSoftware },
  ];
  return (
    <article className="build-card">
      <div className="build-card__media">
        <div className="build-card__media-top"><span>BUILD LOG / {String(index + 1).padStart(2, '0')}</span><span>{build.mediaType.toUpperCase()}</span></div>
        <div className="instagram-frame">
          <iframe
            src={`https://www.instagram.com/reel/${build.postId}/embed/`}
            title={`${build.projectName} Instagram reel`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture; web-share"
          />
        </div>
      </div>
      <div className="build-card__content">
        <div className="build-card__meta"><span>{build.track ?? 'TEAM PROJECT'}</span><time dateTime={build.postedAt}>{build.postedAt}</time></div>
        <h3>{build.projectName}</h3>
        <p className="build-card__summary">{build.summary}</p>
        {stacks.map((stack) => (
          <div className="stack-row" key={stack.label}>
            <span className="micro-label">{stack.label}</span>
            <div className="stack-list">
              {stack.names.length > 0
                ? stack.names.map((name) => <span className="stack-chip" key={name}>{name}</span>)
                : <span className="stack-chip stack-chip--muted">NOT NAMED IN SOURCE</span>}
            </div>
          </div>
        ))}
        <p className="source-note">SOURCE: TEAM CAPTION (SELF-REPORTED) · CONFIDENCE: {build.confidence.toUpperCase()}</p>
        <p className="source-note">{build.sourceNote}</p>
        <div className="build-card__links">
          <a className="text-link" href={build.postUrl} target="_blank" rel="noreferrer">VIEW BUILD <span aria-hidden="true">↗</span></a>
          {build.projectUrl && <a className="text-link" href={build.projectUrl} target="_blank" rel="noreferrer">VISIT PROJECT SITE <span aria-hidden="true">↗</span></a>}
          {build.repoUrl && <a className="text-link" href={build.repoUrl} target="_blank" rel="noreferrer">VIEW REPO <span aria-hidden="true">↗</span></a>}
        </div>
        {!build.repoUrl && <p className="source-note">Repository link not publicly confirmed.</p>}
        <details className="evidence-details">
          <summary>Evidence &amp; limitations</summary>
          <p>{build.limitations}</p>
          <p>{build.mediaDescription}</p>
        </details>
      </div>
    </article>
  );
}

export function BuildLogSection() {
  return (
    <section className="build-log-section" id="builds" aria-labelledby="builds-heading">
      <div className="section-shell">
        <div className="section-heading section-heading--builds" id="instagram">
          <div>
            <div className="eyebrow"><span>INSTAGRAM / BUILD LOG</span><span>PUBLIC SOURCE MATERIAL</span></div>
            <h2 id="builds-heading">Real work.<br /><em>Original posts.</em></h2>
          </div>
          <div className="section-copy-block">
            <p className="section-copy">Four team-promoted builds and learning systems had enough caption evidence to include. Watch the original reels and inspect exactly what each source names.</p>
            <p className="evidence-footnote"><span className="status-dot" /> {teamProfile.ethos} Bio domains: {teamProfile.domains.join(' · ')}.</p>
            <a className="text-link" href="https://www.instagram.com/scorpious_2.0/" target="_blank" rel="noreferrer">FOLLOW @SCORPIOUS_2.0 <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="build-grid">
          {verifiedBuilds.map((build, index) => <BuildCard build={build} index={index} key={build.postId} />)}
        </div>
        <div className="build-log-note"><span className="note-marker">!</span><p>Public captions are team self-reports, not independent technical verification. The source audit lists what was included and what could not be substantiated.</p><a className="text-link" href="/INSTAGRAM_AUDIT.md" target="_blank">READ THE AUDIT <span aria-hidden="true">↗</span></a></div>
      </div>
    </section>
  );
}

interface LeadProjectProps {
  onPitch: () => void;
}

export function LeadProjectSection({ onPitch }: LeadProjectProps) {
  return (
    <section className="lead-section" id="lead-project" aria-labelledby="lead-heading">
      <div className="lead-section__grid" aria-hidden="true" />
      <div className="section-shell lead-section__content">
        <div className="eyebrow"><span>OPEN PROJECT LEADERSHIP</span><span>NO GATEKEEPING / BUILD TOGETHER</span></div>
        <div className="lead-section__main">
          <div>
            <p className="kicker">BRING THE PROBLEM. WE’LL BUILD THE SQUAD.</p>
            <h2 id="lead-heading">You don’t need<br />permission to <em>lead.</em></h2>
          </div>
          <div className="lead-section__aside">
            <p>Propose a problem, choose a track, and ask for the hardware or compute that could move it forward. Any visitor can draft a pitch—no account or email address required.</p>
            <ul className="lead-points">
              <li><span>01</span> Choose a track</li>
              <li><span>02</span> Define the build and resources</li>
              <li><span>03</span> Save a card or open an email draft</li>
            </ul>
            <button className="button button--primary button--wide" type="button" onClick={onPitch}>OPEN SQUAD BUILDER <span aria-hidden="true">↗</span></button>
            <p className="mail-disclosure">Your draft stays in this browser. Opening email does not send anything; you review and send it from your own mail app.</p>
          </div>
        </div>
        <div className="team-contact" id="instagram">
          <div><span className="micro-label">TEAM CONTACT</span><a href="mailto:scorpious2.0srtx@gmail.com">SCORPIOUS2.0SRTX@GMAIL.COM <span aria-hidden="true">↗</span></a></div>
          <div><span className="micro-label">DIRECT / PHONE</span><a href="tel:7259187879">7259187879 <span aria-hidden="true">↗</span></a></div>
          <div><span className="micro-label">FOLLOW THE BUILD LOG</span><a href="https://www.instagram.com/scorpious_2.0/" target="_blank" rel="noreferrer">@SCORPIOUS_2.0 <span aria-hidden="true">↗</span></a></div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer section-shell">
      <a className="brand-lockup brand-lockup--footer" href="#top" aria-label="SCORPIOUS 2.0 back to top">
        <svg className="brand-mark" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="13" /><path d="M18 2v32M2 18h32M8 8l20 20M28 8 8 28" /><circle cx="18" cy="18" r="4" /></svg>
        <span className="brand-wordmark">SCORPIOUS<span>_2.0</span></span>
      </a>
      <p>Build something that has to work.<br /><span>Then leave the door open.</span></p>
      <div className="footer-links">
        <a href="https://www.instagram.com/scorpious_2.0/" target="_blank" rel="noreferrer">INSTAGRAM ↗</a>
        <a href="https://github.com/samarthsm620-prog" target="_blank" rel="noreferrer">GITHUB ↗</a>
        <a href="mailto:scorpious2.0srtx@gmail.com">EMAIL ↗</a>
      </div>
      <span className="footer-copyright">© SCORPIOUS_2.0 / OPEN BY DESIGN</span>
    </footer>
  );
}
