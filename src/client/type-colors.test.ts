import { expect, it } from 'vitest';
import { AllTypes } from '../shared/types';
import { TYPE_COLORS } from './type-colors';

const MIN_CONTRAST = 4.5;

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it.each(AllTypes.map((type) => [type.label, TYPE_COLORS[type.name]] as const))(
  '%s text is readable on its colour',
  (_, { background, text }) => {
    const [light = 0, dark = 0] = [luminance(background), luminance(text)].sort((a, b) => b - a);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(MIN_CONTRAST);
  },
);
