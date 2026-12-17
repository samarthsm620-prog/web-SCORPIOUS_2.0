import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import type { MutableRefObject } from 'react';
import { verifiedBuilds, type VerifiedBuild } from '../../data/builds';
import SceneErrorBoundary from './SceneErrorBoundary';
import { BrandEmblem, BrandLockup } from './BrandLogo';
import XrayHud from './XrayHud';
import DroneCalloutOverlay from './DroneCalloutOverlay';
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
    title: 'IDEATION',
    copy: 'Write the failure mode, target user, and measurable output before selecting parts.',
    detail: '00_IDEATION / DEFINE INPUTS',
  },
  {
    index: 1,
    code: '01',
    title: 'SIMULATION',
    copy: 'Model the control loop, data path, and constraints before committing to hardware.',
    detail: '01_SIMULATION / MODEL SYSTEM',
  },
  {
    index: 2,
    code: '02',
    title: 'PROTOTYPING',
    copy: 'Assemble the minimum circuit or service and record the first working signal.',
    detail: '02_PROTOTYPING / BUILD MINIMUM',
  },
  {
    index: 3,
    code: '03',
    title: 'STRESS TEST',
    copy: 'Drive the system past nominal load and log thermal, latency, and recovery behavior.',
    detail: '03_STRESS_TEST / LOG FAILURE',
  },
  {
    index: 4,
    code: '04',
    title: 'DEPLOYMENT',
    copy: 'Ship the tested build, pin the revision, and publish the operating notes and source links.',
    detail: '04_DEPLOYMENT / PIN REVISION',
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
            <h2 id="pipeline-heading">One system.<br /><em>Five recorded states.</em></h2>
          </div>
          <p className="section-copy">The assembly separates along local axes as the state changes. Scroll or select a step to inspect the hardware.</p>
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
                <div className="pipeline-panel__rule"><span /> <span>SCORPIOUS_2.0 / RECORDED BUILD STATE</span></div>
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
  const calloutLayerRef = useRef<HTMLDivElement | null>(null);

  return (
    <section className={`experience${xray ? ' is-xray' : ''}`} aria-label="SCORPIOUS engineering hero and pipeline">
      <div className="experience__stage" aria-hidden="true">
        <SceneErrorBoundary fallback={<DroneFallback />}>
          <Suspense fallback={<DroneFallback />}>
            <DroneScene progressRef={progressRef} scanTrigger={scanTrigger} xrayRef={xrayRef} calloutLayerRef={calloutLayerRef} />
          </Suspense>
        </SceneErrorBoundary>
        <div className="stage-readout stage-readout--top"><span>CORE / BLDC-04</span><span>36° 49′ 31.2″ N</span></div>
        <div className="stage-readout stage-readout--bottom"><span>DRONE SYSTEM / EXPLODED VIEW</span><span>SCROLL TO DECONSTRUCT ↓</span></div>
      </div>
      <div className="experience__hud">
        <XrayHud enabled={xray} onToggle={onToggleXray} />
        <DroneCalloutOverlay
          layerRef={calloutLayerRef}
          progressRef={progressRef}
          xrayRef={xrayRef}
          mobile={smallViewport}
        />
      </div>
      <div className="experience__content">
        <section className="hero-section" id="top" aria-labelledby="hero-heading">
          <BrandEmblem />
          <div className="hero-section__content section-shell">
            <div className="hero-copy">
              <div className="hero-status"><span className="status-dot" /> BUILD ACCESS / OPEN TO ALL</div>
              <p className="hero-index">SYSTEMS / 00—04 <span>·</span> STUDENT ENGINEERING COLLECTIVE</p>
              <h1 id="hero-heading">Measure systems.<br /><em>Ship the build.</em></h1>
              <p className="hero-description">We build flight hardware, train edge models, develop Arduino resources, and ship useful web tools. Every project starts with a clear spec and a testable outcome.</p>
              <div className="hero-actions">
                <a className="button button--primary" href="#lead-project">PITCH &amp; LEAD <span aria-hidden="true">↗</span></a>
                <a className="button button--ghost" href="#builds">INSPECT REAL BUILDS <span aria-hidden="true">↓</span></a>
              </div>
              <div className="hero-footnote"><span>01 / 04</span><span>IDEATION → SIMULATION → PROTOTYPING → DEPLOYMENT</span></div>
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
    title: 'Robotics / Drones',
    accent: 'orange',
    description: 'Airframes, actuators, sensing, and control loops designed around real build constraints.',
    evidence: 'MISSION SKYSAFE X-01',
    note: '24-hour aircraft sprint · flight testing pending in the build update.',
  },
  {
    index: '02',
    title: 'Edge AI',
    accent: 'orange',
    description: 'Applied models, practical inference, and data-to-decision workflows.',
    evidence: 'SCORPIOUSv1',
    note: 'YOLO11n · Ultralytics · NVIDIA Tesla T4 training workflow.',
  },
  {
    index: '03',
    title: 'Cybersecurity / IoT',
    accent: 'orange',
    description: 'Connected systems, threat modeling, secure device behavior, and reliable telemetry.',
    evidence: 'Raspberry Pi · Tailscale',
    note: 'Device security, telemetry, and network integration are in progress.',
  },
  {
    index: '04',
    title: 'Embedded / Full-Stack',
    accent: 'orange',
    description: 'The interfaces and services that make engineering useful to the people using them.',
    evidence: 'BHOOMIKA CLINIC / ECE RESOURCES',
    note: 'JavaScript · Cloudflare Pages · Arduino Uno, Nano, and Explora.',
  },
] as const;

export function TracksSection() {
  return (
    <section className="tracks-section section-shell" aria-labelledby="tracks-heading">
      <div className="section-heading">
        <div>
          <div className="eyebrow"><span>OPEN PROJECT LANES</span><span>01—04</span></div>
          <h2 id="tracks-heading">Four tracks.<br /><em>One test bench.</em></h2>
        </div>
        <p className="section-copy">Select the subsystem you can measure. Pair the required hardware, code, and test method in the brief.</p>
      </div>
      <div className="track-grid">
        {trackTiles.map((tile) => (
          <article className={`track-tile track-tile--${tile.accent}`} key={tile.index}>
            <div className="track-tile__top"><span>{tile.index} / TRACK</span><span className="track-tile__cross" aria-hidden="true">+</span></div>
            <h3>{tile.title}</h3>
            <p>{tile.description}</p>
            <div className="track-tile__evidence">
              <span className="micro-label">PROJECT NOTE</span>
              <strong>{tile.evidence}</strong>
              <span>{tile.note}</span>
            </div>
            <span className="track-tile__corner" aria-hidden="true">SC_2.0</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function BuildCard({ build, index }: { build: VerifiedBuild; index: number }) {
  const stacks = [
    { label: 'HARDWARE', names: build.namedHardware },
    { label: 'SOFTWARE', names: build.namedSoftware },
  ].filter((stack) => stack.names.length > 0);
  return (
    <article className="build-card">
      <div className="build-card__media">
        <div className="build-card__media-top"><span>BUILD LOG / {String(index + 1).padStart(2, '0')}</span><span>LOCAL POSTER / REEL LINK</span></div>
        <div className="build-poster">
          <img src={build.posterUrl} alt={`${build.projectName} project poster`} loading="lazy" />
          <span className="build-poster__index" aria-hidden="true">SC_2.0 / {String(index + 1).padStart(2, '0')}</span>
        </div>
      </div>
      <div className="build-card__content">
        <div className="build-card__meta"><span>{build.track ?? 'TEAM PROJECT'}</span><time dateTime={build.postedAt}>{build.postedAt}</time></div>
        <h3>{build.projectName}</h3>
        <p className="build-card__status"><span className="status-dot" /> {build.status}</p>
        <p className="build-card__summary">{build.summary}</p>
        {stacks.map((stack) => (
          <div className="stack-row" key={stack.label}>
            <span className="micro-label">{stack.label}</span>
            <div className="stack-list">
              {stack.names.map((name) => <span className="stack-chip" key={name}>{name}</span>)}
            </div>
          </div>
        ))}
        <div className="build-card__links">
          <a className="text-link" href={build.postUrl} target="_blank" rel="noreferrer">WATCH BUILD REEL <span aria-hidden="true">↗</span></a>
          {build.projectUrl && <a className="text-link" href={build.projectUrl} target="_blank" rel="noreferrer">VISIT PROJECT SITE <span aria-hidden="true">↗</span></a>}
          {build.repoUrl && <a className="text-link" href={build.repoUrl} target="_blank" rel="noreferrer">VIEW REPO <span aria-hidden="true">↗</span></a>}
        </div>
      </div>
    </article>
  );
}

export function BuildLogSection() {
  return (
    <section className="build-log-section" id="builds" aria-labelledby="builds-heading">
      <div className="section-shell">
        <div className="section-heading section-heading--builds">
          <div>
            <div className="eyebrow"><span>PROJECTS / BUILD LOG</span><span>FLIGHT · EDGE AI · CYBERSECURITY / IOT · EMBEDDED · WEB</span></div>
            <h2 id="builds-heading">Build logs.<br /><em>Systems in use.</em></h2>
          </div>
          <div className="section-copy-block">
            <p className="section-copy">From YOLO11n training and a 24-hour aircraft sprint to a live clinic site and Arduino learning tools. Each card opens the original build reel.</p>
            <a className="text-link" href="https://www.instagram.com/scorpious_2.0/" target="_blank" rel="noreferrer">FOLLOW THE BUILD LOG <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="build-grid">
          {verifiedBuilds.map((build, index) => <BuildCard build={build} index={index} key={build.postId} />)}
        </div>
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
            <p className="kicker">SPECIFY THE FAILURE. RECORD THE TEST.</p>
            <h2 id="lead-heading">Write the spec.<br /><em>Lead the test.</em></h2>
          </div>
          <div className="lead-section__aside">
            <p>Choose a domain, list the hardware or teammates required, and export a lab spec brief. No account is required.</p>
            <ul className="lead-points">
              <li><span>01</span> Choose a domain</li>
              <li><span>02</span> List hardware and teammates</li>
              <li><span>03</span> Copy the lab spec brief</li>
            </ul>
            <button className="button button--primary button--wide" type="button" onClick={onPitch}>OPEN LAB SPEC <span aria-hidden="true">↗</span></button>
            <p className="mail-disclosure">Your draft stays in this browser. Opening email does not send anything; you review and send it from your own mail app.</p>
          </div>
        </div>
        <div className="team-contact" id="team-contact">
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
        <BrandLockup />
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
