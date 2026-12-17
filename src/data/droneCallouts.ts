export interface DroneCallout {
  index: string;
  material: string;
  title: string;
  detail: string;
  anchor: [number, number, number];
  lane: 'left' | 'right';
}

export const DRONE_CALLOUTS: DroneCallout[] = [
  { index: '01', material: 'CFRP', title: 'Carbon Arm', detail: 'Torsion spar', anchor: [1.32, 0.16, 0.06], lane: 'right' },
  { index: '02', material: 'BLDC', title: 'Rotor', detail: 'Rotating assembly', anchor: [2.2, 0.66, 0.16], lane: 'right' },
  { index: '03', material: 'COPPER', title: 'Stator Winding', detail: 'Laminated core', anchor: [2.35, 0.45, 0.08], lane: 'right' },
  { index: '04', material: 'DRIVE', title: 'Actuator Core', detail: 'Precision stack', anchor: [0.16, 0.36, 0.28], lane: 'right' },
  { index: '05', material: 'SENSOR', title: 'LiDAR', detail: '360° optical sweep', anchor: [0.02, 0.82, 0.72], lane: 'right' },
];
