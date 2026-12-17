export const trackNames = [
  'Robotics',
  'Cybersecurity',
  'AI',
  'IoT',
  'Full-Stack',
] as const;

export type TrackName = (typeof trackNames)[number];

export interface TrackInfo {
  name: TrackName;
  index: string;
  description: string;
  accent: 'orange' | 'cyan';
}

export const tracks: readonly TrackInfo[] = [
  {
    name: 'Robotics',
    index: '01',
    description: 'Autonomous machines, flight systems, actuators, and control.',
    accent: 'orange',
  },
  {
    name: 'Cybersecurity',
    index: '02',
    description: 'Secure systems, threat modeling, and resilient infrastructure.',
    accent: 'cyan',
  },
  {
    name: 'AI',
    index: '03',
    description: 'Applied models, edge inference, and useful automation.',
    accent: 'orange',
  },
  {
    name: 'IoT',
    index: '04',
    description: 'Connected devices, sensing, and dependable telemetry.',
    accent: 'cyan',
  },
  {
    name: 'Full-Stack',
    index: '05',
    description: 'The software, interfaces, and services that make systems usable.',
    accent: 'orange',
  },
] as const;

export const resourceRequestOptions = [
  'Flight hardware / airframe access',
  'Sensors, actuators, or motor-control bench',
  'Microcontroller / embedded development board',
  'Edge compute or GPU time',
  'Network / RF test environment',
  'Software, API, or hosting support',
  'Fabrication tools or materials',
] as const;
