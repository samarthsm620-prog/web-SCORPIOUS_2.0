import type { TrackName } from './tracks';

export interface VerifiedBuild {
  postId: string;
  postUrl: string;
  postedAt: string;
  projectName: string;
  track: TrackName | null;
  summary: string;
  problem: string;
  approach: string;
  /** Real build photo, CAD render or circuit diagram. Put the file in /public and name it here. */
  image?: { src: string; alt: string };
  sourceNote: string;
  namedHardware: readonly string[];
  namedSoftware: readonly string[];
  mediaType: 'post' | 'reel';
  mediaDescription: string;
  evidence: 'build' | 'resource-build';
  confidence: 'high' | 'medium';
  limitations: string;
  projectUrl?: string;
  /** Set only when the repository is confirmed to be the source of this project. */
  repoUrl?: string;
}

// Projects are included only where the account's public caption names a real build or website.
// Stacks remain empty when the source post does not name hardware or software.
export const verifiedBuilds: readonly VerifiedBuild[] = [
  {
    postId: 'Dg47jioTh7j',
    postUrl: 'https://www.instagram.com/reel/Dg47jioTh7j/',
    postedAt: '2026-12-13',
    projectName: 'SCORPIOUSv1',
    problem: 'Detect and classify objects in images.',
    approach: 'Dataset prep, annotation processing and class mapping, then YOLO11n training on a GPU.',
    track: 'AI',
    summary: 'An AI-based object-detection project. The team describes dataset preparation, annotation processing, class mapping, and GPU-based model training.',
    sourceNote: 'The post identifies an AI object-detection project using YOLO11n and describes dataset/annotation preparation, class mapping, and GPU training.',
    namedHardware: ['NVIDIA Tesla T4'],
    namedSoftware: ['YOLO11n', 'Ultralytics'],
    mediaType: 'reel',
    mediaDescription: 'Official team reel. Instagram’s public auto-description is tentative; the actual frames could not be independently inspected during the audit.',
    evidence: 'build',
    confidence: 'medium',
    limitations: 'The caption is the team’s self-report; the training run, model results, and deployment were not independently verified. No additional stack items are inferred.',
  },
  {
    postId: 'DfwnE74z_Q4',
    postUrl: 'https://www.instagram.com/reel/DfwnE74z_Q4/',
    postedAt: '2026-11-15',
    projectName: 'MISSION SKYSAFE X-01',
    problem: 'Make an aircraft inside a 24-hour sprint.',
    approach: 'Airframe built as a timed challenge. Testing was still pending when posted.',
    track: 'Robotics',
    summary: 'An aircraft build sprint. The post says the team was making an aircraft within 24 hours and that testing had not yet been completed at the time of posting.',
    sourceNote: 'The caption describes an aircraft build sprint planned within 24 hours and says testing was still pending.',
    namedHardware: [],
    namedSoftware: [],
    mediaType: 'reel',
    mediaDescription: 'Official team reel; the public preview suggests a propeller, but the clip’s frames were not independently viewable during the audit.',
    evidence: 'build',
    confidence: 'medium',
    limitations: 'The account reports the build challenge, but the test results were explicitly pending. No specific component model, hardware stack, or software is named in the caption.',
  },
  {
    postId: 'DgFlOTATSlH',
    postUrl: 'https://www.instagram.com/reel/DgFlOTATSlH/',
    postedAt: '2026-11-23',
    projectName: 'Bhoomika Dental Clinic',
    problem: 'Put a clinic’s booking and patient information online.',
    approach: 'Website covering booking, services, clinic details and oral-health guidance.',
    track: 'Full-Stack',
    summary: 'A team-promoted website launch for the clinic, covering booking, clinic information, services, oral-health resources, and patient guidance.',
    sourceNote: 'The caption presents a clinic website with booking, clinic details, services, oral-health resources, and patient guidance.',
    namedHardware: [],
    namedSoftware: [],
    mediaType: 'reel',
    mediaDescription: 'Official team reel. The public Instagram visual label is generic and tentative; the clip was not independently inspected during the audit.',
    evidence: 'build',
    confidence: 'medium',
    limitations: 'The caption supports a website project, but does not name a framework, language, or hardware/software stack.',
    projectUrl: 'https://bhoomika-dental-clinic.pages.dev/',
    repoUrl: 'https://github.com/samarthsm620-prog/bhoomika-dental-clinic',
  },
  {
    postId: 'DdMZ7otToot',
    postUrl: 'https://www.instagram.com/reel/DdMZ7otToot/',
    postedAt: '2026-09-12',
    projectName: 'SCORPIOUS 2.0 ECE HUB',
    problem: 'Arduino beginners need downloads, pinouts and first programs together.',
    approach: 'One site with IDE downloads, basics, board pinouts and tutorials.',
    track: 'IoT',
    summary: 'A student-facing electronics resource hub that brings Arduino IDE downloads, programming basics, board pinouts, first programs, and tutorials into one place.',
    sourceNote: 'The caption explicitly names the SCORPIOUS 2.0 ECE hub and its Arduino learning resources for Uno, Nano, and Explora boards.',
    namedHardware: ['Arduino Uno', 'Arduino Nano', 'Arduino Explora'],
    namedSoftware: ['Arduino IDE'],
    mediaType: 'reel',
    mediaDescription: 'Official team reel. The gallery records only the tools and boards named in the caption; implementation details beyond that source are not inferred.',
    evidence: 'resource-build',
    confidence: 'medium',
    limitations: 'The caption supports a learning-resource hub, not a claim that the listed boards were assembled into one deployed product.',
  },
];
