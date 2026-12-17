export const trackNames = [
  'Robotics / Drones',
  'Edge AI',
  'Cybersecurity / IoT',
  'Embedded / Full-Stack',
] as const;

export type TrackName = (typeof trackNames)[number];

export interface TrackInfo {
  name: TrackName;
  index: string;
  description: string;
  accent: 'orange';
}

export const tracks: readonly TrackInfo[] = [
  {
    name: 'Robotics / Drones',
    index: '01',
    description: 'Flight controllers, actuators, airframes, sensing, and control loops.',
    accent: 'orange',
  },
  {
    name: 'Edge AI',
    index: '02',
    description: 'Object detection, annotation pipelines, GPU training, and practical inference.',
    accent: 'orange',
  },
  {
    name: 'Cybersecurity / IoT',
    index: '03',
    description: 'Raspberry Pi, Tailscale, telemetry, and secure network integration in progress.',
    accent: 'orange',
  },
  {
    name: 'Embedded / Full-Stack',
    index: '04',
    description: 'Arduino boards, learning resources, web systems, and device telemetry.',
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
