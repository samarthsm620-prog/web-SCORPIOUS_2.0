import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import TelemetryHeader from './components/dom/TelemetryHeader';
import { revealOnScroll } from './lib/reveal';
import SquadBuilder from './components/dom/SquadBuilder';
import WatcherFace from './components/dom/WatcherFace';
import ScrollTracker from './components/dom/ScrollTracker';
import {
  BuildLogSection,
  HeroSection,
  PipelineSection,
  ReposSection,
  SiteFooter,
  TeamSection,
} from './components/dom/Sections';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const progressRef = useRef(0);
  const activeStepRef = useRef(0);
  const lenisRef = useRef<Lenis | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [scanTrigger, setScanTrigger] = useState(0);
  const [builderOpen, setBuilderOpen] = useState(false);
  const xrayRef = useRef(false);
  const [xray, setXray] = useState(false);

  const onToggleXray = useCallback(() => {
    xrayRef.current = !xrayRef.current;
    setXray(xrayRef.current);
    setScanTrigger((trigger) => trigger + 1);
  }, []);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: !reduceMotion,
      syncTouch: false,
      wheelMultiplier: 0.92,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const refresh = () => ScrollTrigger.refresh();
    void document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh, { once: true });

    return () => {
      window.removeEventListener('load', refresh);
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => revealOnScroll(), []);

  const onProgress = useCallback((value: number) => {
    const progress = Math.min(1, Math.max(0, value));
    progressRef.current = progress;
    const nextStep = Math.min(4, Math.max(0, Math.round(progress * 4)));
    if (activeStepRef.current === nextStep) return;
    setScanTrigger((trigger) => trigger + 1);
    activeStepRef.current = nextStep;
    setActiveStep(nextStep);
  }, []);

  const onStepJump = useCallback((index: number) => {
    if (activeStepRef.current !== index) setScanTrigger((trigger) => trigger + 1);
    activeStepRef.current = index;
    setActiveStep(index);
    progressRef.current = index / 4;
  }, []);

  return (
    <>
      <TelemetryHeader onPitch={() => setBuilderOpen(true)} />
      <main id="main-content">
        <HeroSection />
        <BuildLogSection />
        <PipelineSection
          progressRef={progressRef}
          scanTrigger={scanTrigger}
          activeStep={activeStep}
          lenisRef={lenisRef}
          onProgress={onProgress}
          onStepJump={onStepJump}
          xray={xray}
          xrayRef={xrayRef}
          onToggleXray={onToggleXray}
        />
        <TeamSection onPitch={() => setBuilderOpen(true)} />
        <ReposSection />
      </main>
      <SiteFooter />
      <ScrollTracker />
      <WatcherFace />
      <SquadBuilder open={builderOpen} onClose={() => setBuilderOpen(false)} />
    </>
  );
}
