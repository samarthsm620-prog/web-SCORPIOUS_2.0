import { describe, expect, it } from 'vitest';
import { DRONE_CALLOUTS } from '../src/data/droneCallouts';

describe('drone CAD callouts', () => {
  it('renders one uniquely named callout per assembly part', () => {
    expect(DRONE_CALLOUTS).toHaveLength(5);
    expect(new Set(DRONE_CALLOUTS.map((item) => item.index)).size).toBe(5);
    expect(new Set(DRONE_CALLOUTS.map((item) => item.title.toLowerCase())).size).toBe(5);
    expect(new Set(DRONE_CALLOUTS.map((item) => item.anchor.join(','))).size).toBe(5);
    expect(DRONE_CALLOUTS.every((item) => item.anchor.length === 3 && item.lane === 'right')).toBe(true);
  });

  it('keeps the tag and descriptor distinct from each title', () => {
    for (const item of DRONE_CALLOUTS) {
      expect(item.material.toLowerCase()).not.toBe(item.title.toLowerCase());
      expect(item.detail.toLowerCase()).not.toBe(item.title.toLowerCase());
    }
  });
});
