import { describe, expect, it } from 'vitest';
import { computeAngleForMode } from './useInclinometer';

describe('computeAngleForMode (Çoklu Telefon Tutuş Açıları)', () => {
  it('computes true surface angle in flat mode regardless of pitch/roll direction', () => {
    expect(computeAngleForMode(0, 0, 'flat')).toBe(0);
    expect(computeAngleForMode(4.6, 0, 'flat')).toBeCloseTo(4.6, 1);
    expect(computeAngleForMode(0, 4.6, 'flat')).toBeCloseTo(4.6, 1);
    expect(computeAngleForMode(-8, 0, 'flat')).toBeCloseTo(8, 1);
  });

  it('computes long-edge pitch in edge_landscape mode', () => {
    expect(computeAngleForMode(0, 90, 'edge_landscape')).toBe(0);
    expect(computeAngleForMode(5.5, -88, 'edge_landscape')).toBe(5.5);
    expect(computeAngleForMode(-7.2, 85, 'edge_landscape')).toBe(7.2);
  });

  it('computes deviation from vertical (90 deg) in edge_portrait mode', () => {
    expect(computeAngleForMode(90, 0, 'edge_portrait')).toBe(0);
    expect(computeAngleForMode(84.5, 0, 'edge_portrait')).toBe(5.5);
    expect(computeAngleForMode(-82, 0, 'edge_portrait')).toBe(8);
  });
});
