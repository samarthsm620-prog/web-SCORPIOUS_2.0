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
    description: 'Flight controllers, actuators, airframes, and control loops.',
    accent: 'orange',
  },
  {
    name: 'Cybersecurity / IoT',
    index: '02',
    description: 'RF, kernel, network, and device security tests.',
    accent: 'orange',
  },
  {
    name: 'Edge AI',
    index: '03',
    description: 'YOLO11n training, annotation flows, and GPU inference.',
    accent: 'orange',
  },
  {
    name: 'Embedded / Full-Stack',
    index: '04',
    description: 'Arduino boards, sensors, and serial telemetry.',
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
