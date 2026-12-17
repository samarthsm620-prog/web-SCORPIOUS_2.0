import type { TrackName } from './tracks';

export interface VerifiedBuild {
  postId: string;
  postUrl: string;
  postedAt: string;
  projectName: string;
  track: TrackName | null;
  summary: string;
  status: string;
  namedHardware: readonly string[];
  namedSoftware: readonly string[];
  posterUrl: string;
  projectUrl?: string;
  repoUrl?: string;
}

export const verifiedBuilds: readonly VerifiedBuild[] = [
  {
    postId: 'Dg47jioTh7j',
    postUrl: 'https://www.instagram.com/reel/Dg47jioTh7j/',
    postedAt: '2026-12-13',
    projectName: 'SCORPIOUSv1',
    track: 'Edge AI',
    summary: 'Trained an object detector with YOLO11n through Ultralytics. The workflow covers dataset preparation, annotation processing, class mapping, and GPU training on an NVIDIA Tesla T4.',
    status: 'YOLO11n TRAINING WORKFLOW',
    namedHardware: ['NVIDIA Tesla T4'],
    namedSoftware: ['YOLO11n', 'Ultralytics'],
    posterUrl: '/build-posters/scorpiousv1.svg',
  },
  {
    postId: 'DfwnE74z_Q4',
    postUrl: 'https://www.instagram.com/reel/DfwnE74z_Q4/',
    postedAt: '2026-11-15',
    projectName: 'MISSION SKYSAFE X-01',
    track: 'Robotics / Drones',
    summary: 'Mission SKYSAFE X-01 was built during a 24-hour aircraft sprint. Flight testing was still pending in the build update.',
    status: '24-HOUR AIRCRAFT SPRINT · FLIGHT TEST PENDING',
    namedHardware: [],
    namedSoftware: [],
    posterUrl: '/build-posters/skysafe-x01.svg',
  },
  {
    postId: 'DgFlOTATSlH',
    postUrl: 'https://www.instagram.com/reel/DgFlOTATSlH/',
    postedAt: '2026-11-23',
    projectName: 'Bhoomika Dental Clinic',
    track: 'Embedded / Full-Stack',
    summary: 'A clinic website with appointment booking, clinic details, services, oral-health resources, and patient guidance.',
    status: 'LIVE SITE · CLOUDFLARE PAGES',
    namedHardware: [],
    namedSoftware: ['JavaScript', 'Cloudflare Pages', 'Pages Functions'],
    posterUrl: '/build-posters/bhoomika-clinic.svg',
    projectUrl: 'https://bhoomika-dental-clinic.pages.dev/',
    repoUrl: 'https://github.com/samarthsm620-prog/bhoomika-dental-clinic',
  },
  {
    postId: 'DdMZ7otToot',
    postUrl: 'https://www.instagram.com/reel/DdMZ7otToot/',
    postedAt: '2026-09-12',
    projectName: 'SCORPIOUS 2.0 ECE RESOURCE SYSTEM',
    track: 'Embedded / Full-Stack',
    summary: 'A student-facing reference for Arduino IDE downloads, programming basics, board pinouts, starter sketches, and tutorials for Uno, Nano, and Explora.',
    status: 'ARDUINO LEARNING RESOURCES',
    namedHardware: ['Arduino Uno', 'Arduino Nano', 'Arduino Explora'],
    namedSoftware: ['Arduino IDE'],
    posterUrl: '/build-posters/ece-resource-system.svg',
  },
];
