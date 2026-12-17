// The hero assembly is a procedural illustration, not a documented team airframe.
// Keep `namedHardware` empty unless a public team source names the part.
export interface Subsystem {
  id: string;
  pin: string;
  name: string;
  description: string;
  namedHardware: readonly string[];
}

export const subsystems: readonly Subsystem[] = [
  {
    id: 'motor',
    pin: 'MOTOR',
    name: 'BLDC motor / stator',
    description: 'Copper stator windings produce a rotating field that turns the permanent-magnet rotor.',
    namedHardware: [],
  },
  {
    id: 'lidar',
    pin: 'LIDAR',
    name: 'LiDAR sensor',
    description: 'Times reflected light to estimate the distance to surrounding surfaces.',
    namedHardware: [],
  },
  {
    id: 'pcb',
    pin: 'PCB',
    name: 'Flight controller / PCB layer',
    description: 'Reads the sensors and adjusts motor commands to keep the aircraft stable.',
    namedHardware: [],
  },
  {
    id: 'arm',
    pin: 'ARM',
    name: 'Carbon arm / airframe',
    description: 'Holds each motor away from the centre and carries thrust loads back to the body.',
    namedHardware: [],
  },
];
