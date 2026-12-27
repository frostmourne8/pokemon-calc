import { describe, expect, it } from 'vitest';
import { AllTypes, effectiveness, isTypeName, toType } from './types';

describe('types', () => {
  it('has all 18 types with full names', () => {
    expect(AllTypes).toHaveLength(18);
    expect(toType('Fir').label).toBe('Fire');
  });

  it('reads the chart, with unlisted pairs neutral', () => {
    expect(effectiveness(toType('Fir'), toType('Gra'))).toBe(2);
    expect(effectiveness(toType('Nor'), toType('Gho'))).toBe(0);
    expect(effectiveness(toType('Nor'), toType('Fir'))).toBe(1);
  });

  it('rejects unknown names', () => {
    expect(isTypeName('Fir')).toBe(true);
    expect(isTypeName('Fire')).toBe(false);
    expect(isTypeName(null)).toBe(false);
    expect(() => toType('xyz')).toThrow('No type found with name xyz');
  });
});
