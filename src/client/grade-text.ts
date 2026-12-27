import { formatTimes } from '../shared/format';
import type { Grade } from '../shared/grades';
import type { Ratio } from '../shared/matchups';

export const GRADE_NAMES: Readonly<Record<Grade, string>> = {
  'very-good': 'very good',
  good: 'good',
  neutral: 'neutral',
  bad: 'bad',
  'very-bad': 'very bad',
};

function explain(ratio: Ratio): string {
  if (ratio === null) return 'neither can damage the other';
  if (ratio === Infinity) return "it can't damage you";
  if (ratio === 0) return "you can't damage it";
  if (ratio === 1) return 'you deal as much damage as you take';
  return ratio > 1
    ? `you deal ${formatTimes(ratio)} the damage you take`
    : `you take ${formatTimes(1 / ratio)} the damage you deal`;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** For example "Very good: you deal 8× the damage you take". */
export function describeMatchup(grade: Grade, ratio: Ratio): string {
  return `${capitalise(GRADE_NAMES[grade])}: ${explain(ratio)}`;
}
