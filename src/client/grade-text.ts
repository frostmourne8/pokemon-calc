import { formatTimes } from '../shared/format';
import type { Grade } from '../shared/grades';
import type { Lean, Ratio, Weakness } from '../shared/matchups';
import type { Pokemon } from '../shared/pokemon';

export const GRADE_NAMES: Readonly<Record<Grade, string>> = {
  'very-good': 'very good',
  good: 'good',
  weak: 'weakly good',
  neutral: 'neutral',
  bad: 'bad',
  'very-bad': 'very bad',
};

export const LEAN_NAMES: Readonly<Record<Lean, string>> = {
  offense: 'offensive',
  defense: 'defensive',
  balanced: 'balanced',
};

/** Goes after a grade, or whatever else says that it is good. */
export function leanSuffix(lean: Lean | null): string {
  return lean === null ? '' : ` (${LEAN_NAMES[lean]})`;
}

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

/** For example "Mud-Slap is 3×, but Take Down does more". */
export function explainWeakness({ strengths }: Pokemon, { attack, multiplier, better }: Weakness): string {
  const nameOf = ({ name, label }: Weakness['attack']): string => strengths?.[name]?.name ?? label;
  return `${nameOf(attack)} is ${formatTimes(multiplier)}, but ${nameOf(better)} does more`;
}

/** For example "Very good: you deal 8× the damage you take (balanced)". */
export function describeMatchup(grade: Grade, ratio: Ratio, lean: Lean | null): string {
  return `${capitalise(GRADE_NAMES[grade])}: ${explain(ratio)}${leanSuffix(lean)}`;
}
