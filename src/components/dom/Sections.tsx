import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import type { MutableRefObject } from 'react';
import { verifiedBuilds, type VerifiedBuild } from '../../data/builds';
import { repositories } from '../../data/repos';
import { teamProfile } from '../../data/teamProfile';
import { tracks } from '../../data/tracks';
import SceneErrorBoundary from './SceneErrorBoundary';
import { BrandEmblem, BrandLockup } from './BrandLogo';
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

const buildId = (index: number) => `SC-${String(index + 1).padStart(2, '0')}`;
const unique = (names: string[]) => Array.from(new Set(names));
const hardware = unique(verifiedBuilds.flatMap((build) => [...build.namedHardware]));
const software = unique(verifiedBuilds.flatMap((build) => [...build.namedSoftware]));

export function HeroSection() {
  return (
    <section className="hero shell" id="top" aria-labelledby="hero-heading">
      <div className="hero__lede">
        <p className="label">LAB NOTEBOOK / STUDENT ENGINEERING COLLECTIVE</p>
        <h1 id="hero-heading">We build aircraft, detection models and websites.</h1>
        <p className="prose">Each build is logged with its stack, its source and what is still untested.</p>
        <div className="actions">
          <a className="button button--primary" href="#builds">READ THE BUILD LOG <span aria-hidden="true">↓</span></a>
          <a className="button" href="#lead-project">PITCH A PROJECT <span aria-hidden="true">→</span></a>
        </div>
      </div>

      <div className="spec" aria-label="Technical summary">
        <table>
          <caption><span>BUILD INDEX</span><span>{String(verifiedBuilds.length).padStart(2, '0')} ENTRIES</span></caption>
          <thead><tr><th scope="col">ID</th><th scope="col">PROJECT</th><th scope="col">LANE</th><th scope="col">LOGGED</th></tr></thead>
          <tbody>
            {verifiedBuilds.map((build, index) => (
              <tr key={build.postId}>
                <td>{buildId(index)}</td>
                <th scope="row"><a href={`#${buildId(index)}`}>{build.projectName}</a></th>
                <td>{build.track}</td>
                <td><time dateTime={build.postedAt}>{build.postedAt}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl>
          <div><dt>HARDWARE NAMED</dt><dd>{hardware.join(' · ')}</dd></div>
          <div><dt>SOFTWARE NAMED</dt><dd>{software.join(' · ')}</dd></div>
          <div>
            <dt>OPEN REPOS</dt>
            <dd>{repositories.map((repo) => <a key={repo.name} href={repo.url} target="_blank" rel="noreferrer">{repo.name} ↗</a>)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

const pipelineSteps = [
  { code: '00', title: 'IDEATION', copy: 'Write down the problem and the constraint that makes it hard.', out: ['Problem statement', 'Constraint list', 'Named lead and lane'] },
  { code: '01', title: 'PROTOTYPE', copy: 'Build the smallest version that can fail usefully.', out: ['Bench rig or code branch', 'Bill of materials', 'Wiring or interface sketch'] },
  { code: '02', title: 'VALIDATION', copy: 'Test against the constraint. Record what broke.', out: ['Test procedure', 'Measured results', 'Failure log'] },
  { code: '03', title: 'INTEGRATION', copy: 'Join hardware and software, then check each handoff.', out: ['Pin, message and API map', 'End-to-end run', 'Open fault list'] },
  { code: '04', title: 'DEPLOYMENT', copy: 'Ship it with enough notes for someone else to rebuild it.', out: ['Repository or write-up', 'Demo or bench record', 'Known limits'] },
];

interface PipelineProps {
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

/** True once the element is close to the viewport, so 3D loads (and flies in) when it can be seen. */
function useNearViewport(ref: MutableRefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || near) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setNear(true);
    }, { rootMargin: '100px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, near]);
  return near;
}

export function PipelineSection({ progressRef, scanTrigger, activeStep, lenisRef, onProgress, onStepJump, xray, xrayRef, onToggleXray }: PipelineProps) {
  const smallViewport = useSmallViewport();
  const stepsRef = useRef<HTMLOListElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const near = useNearViewport(viewportRef);

  useLayoutEffect(() => {
    const steps = stepsRef.current;
    if (!steps) return undefined;
    const trigger = ScrollTrigger.create({
      id: 'scorpious-pipeline',
      trigger: steps,
      start: 'top center',
      end: 'bottom center',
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
    const target = trigger.start + (trigger.end - trigger.start) * ((index + 0.5) / pipelineSteps.length);
    const lenis = lenisRef.current;
    if (lenis) lenis.scrollTo(target, { immediate: window.matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 0.9, lock: true });
    else window.scrollTo({ top: target, behavior: 'smooth' });
  };

  return (
    <section className="block shell" id="pipeline" aria-labelledby="pipeline-heading">
      <header className="block__head">
        <p className="label">[02] PIPELINE / 00–04</p>
        <h2 id="pipeline-heading">From problem to deployment</h2>
        <p className="prose">Five stages. A stage is done when its outputs exist.</p>
      </header>

      <div className="pipeline">
        <ol className="timeline" ref={stepsRef}>
          {pipelineSteps.map((step, index) => (
            <li className={`stage${activeStep === index ? ' is-active' : ''}`} key={step.code} aria-current={activeStep === index ? 'step' : undefined}>
              <div className="stage__body">
                <p className="stage__code">{step.code}_{step.title}</p>
                <h3>{step.copy}</h3>
                <ul>
                  {step.out.map((item, n) => <li key={item}><span>{step.code}.{n + 1}</span>{item}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </ol>

        <div className="viewport" ref={viewportRef}>
          <div className="viewport__bar"><span>FIG.1 / QUAD ASSEMBLY (ILLUSTRATIVE)</span><span>STAGE {pipelineSteps[activeStep]?.code}</span></div>
          <div className="viewport__stage">
            {smallViewport || !near ? (
              <DroneFallback />
            ) : (
              <SceneErrorBoundary fallback={<DroneFallback />}>
                <Suspense fallback={<DroneFallback />}>
                  <DroneScene progressRef={progressRef} scanTrigger={scanTrigger} xrayRef={xrayRef} />
                </Suspense>
              </SceneErrorBoundary>
            )}
            {!smallViewport && <XrayHud enabled={xray} onToggle={onToggleXray} />}
          </div>
          <nav className="stepper" aria-label="Engineering pipeline stages">
            {pipelineSteps.map((step, index) => (
              <button type="button" key={step.code} className={activeStep === index ? 'is-active' : ''} aria-label={`${step.code} ${step.title}`} onClick={() => jumpTo(index)}>{step.code}</button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}

function BuildMedia({ build }: { build: VerifiedBuild }) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <div className="media media--reel">
        <iframe src={`https://www.instagram.com/reel/${build.postId}/embed/`} title={`${build.projectName} build reel`} referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; web-share" />
      </div>
    );
  }
  return (
    <div className="media">
      {build.image
        ? <img src={build.image.src} alt={build.image.alt} loading="lazy" />
        : <span className="media__empty">PHOTO / CAD / SCHEMATIC<br />NOT YET ON FILE</span>}
      <button type="button" className="button button--small" onClick={() => setPlaying(true)}>▶ LOAD BUILD REEL</button>
    </div>
  );
}

function Tags({ label, names }: { label: string; names: readonly string[] }) {
  return (
    <div className="tags">
      <span className="label">{label}</span>
      {names.length > 0
        ? names.map((name) => <span className="tag" key={name}>{name}</span>)
        : <span className="tag tag--empty">NOT NAMED IN SOURCE</span>}
    </div>
  );
}

export function BuildLogSection() {
  return (
    <section className="block shell" id="builds" aria-labelledby="builds-heading">
      <header className="block__head">
        <p className="label">[01] BUILDS / SELF-REPORTED</p>
        <h2 id="builds-heading">Build log</h2>
        <p className="prose">Entries come from the team’s public posts. Unnamed parts stay unnamed.</p>
      </header>
      <div className="bento">
        {verifiedBuilds.map((build, index) => (
          <article className="card" id={buildId(index)} key={build.postId}>
            <div className="card__bar"><span>{buildId(index)}</span><span>{build.track}</span><time dateTime={build.postedAt}>{build.postedAt}</time></div>
            <BuildMedia build={build} />
            <div className="card__body">
              <h3>{build.projectName}</h3>
              <dl className="notes">
                <dt>PROBLEM</dt><dd>{build.problem}</dd>
                <dt>APPROACH</dt><dd>{build.approach}</dd>
              </dl>
              <Tags label="HW" names={build.namedHardware} />
              <Tags label="SW" names={build.namedSoftware} />
              <details>
                <summary>EVIDENCE + LIMITS / CONFIDENCE {build.confidence.toUpperCase()}</summary>
                <p>{build.limitations}</p>
              </details>
              <div className="card__links">
                <a href={build.postUrl} target="_blank" rel="noreferrer">SOURCE POST ↗</a>
                {build.projectUrl && <a href={build.projectUrl} target="_blank" rel="noreferrer">DEMO ↗</a>}
                {build.repoUrl ? <a href={build.repoUrl} target="_blank" rel="noreferrer">GITHUB ↗</a> : <span>NO PUBLIC REPO</span>}
              </div>
            </div>
          </article>
        ))}
      </div>
      <a className="link" href="/INSTAGRAM_AUDIT.md" target="_blank">SOURCE AUDIT ↗</a>
    </section>
  );
}

export function TeamSection({ onPitch }: { onPitch: () => void }) {
  return (
    <section className="block shell" id="team" aria-labelledby="team-heading">
      <header className="block__head">
        <p className="label">[03] TEAM / OPEN TO ANY STUDENT</p>
        <h2 id="team-heading">Pick a lane, lead a build</h2>
        <p className="prose">{teamProfile.ethos}</p>
      </header>

      <div className="team">
        <ul className="lanes">
          {tracks.map((track) => (
            <li key={track.name}><span>{track.index}</span><h3>{track.name}</h3><p>{track.description}</p></li>
          ))}
        </ul>
        <aside className="team__aside"><BrandEmblem /></aside>
      </div>

      <div className="pitch" id="lead-project">
        <div>
          <p className="label">PROPOSE A BUILD</p>
          <h3>State the problem, the lane and the bench time you need.</h3>
          <p className="prose">The draft stays in your browser until you email it yourself.</p>
        </div>
        <button className="button button--primary" type="button" onClick={onPitch}>OPEN SQUAD BUILDER <span aria-hidden="true">→</span></button>
      </div>

      <dl className="contact">
        <div><dt>EMAIL</dt><dd><a href="mailto:scorpious2.0srtx@gmail.com">scorpious2.0srtx@gmail.com</a></dd></div>
        <div><dt>PHONE</dt><dd><a href="tel:7259187879">7259187879</a></dd></div>
        <div><dt>INSTAGRAM</dt><dd><a href="https://www.instagram.com/scorpious_2.0/" target="_blank" rel="noreferrer">{teamProfile.handle} ↗</a></dd></div>
        <div><dt>ALSO ACTIVE IN</dt><dd>{teamProfile.domains.join(' · ')}</dd></div>
      </dl>
    </section>
  );
}

export function ReposSection() {
  return (
    <section className="block shell" id="repos" aria-labelledby="repos-heading">
      <header className="block__head">
        <p className="label">[04] REPOS / PUBLIC</p>
        <h2 id="repos-heading">Read the source</h2>
      </header>
      <ul className="repos">
        {repositories.map((repo, index) => (
          <li key={repo.name}>
            <a href={repo.url} target="_blank" rel="noreferrer">
              <span>R-{String(index + 1).padStart(2, '0')}</span><strong>{repo.name}</strong><em>{repo.what}</em><span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer shell">
      <a className="brand-lockup" href="#top" aria-label="SCORPIOUS 2.0 back to top"><BrandLockup /></a>
      <span>BLR-IN</span>
      <a href="https://github.com/samarthsm620-prog" target="_blank" rel="noreferrer">GITHUB ↗</a>
    </footer>
  );
}
