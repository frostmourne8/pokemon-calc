/** Attacks that can miss with each hit do so 1 time in 10. */
const HIT_CHANCE = 0.9;
/** How likely each hit of an attack with 2 to 5 is: 3 on average, or a little more since Gen 5. */
const TWO_TO_FIVE = [1, 1, 0.625, 0.25, 0.125];

/** How likely an attack is to get to each of its hits. */
function chances(about: string): readonly number[] {
  if (/\bhits twice\b/i.test(about)) return [1, 1];
  const [, first, last = first] = /\bhits (\d+)(?:-(\d+))? times\b/i.exec(about) ?? [];
  if (first === undefined || last === undefined) return [1];
  if (first === '2' && last === '5') return TWO_TO_FIVE;
  const least = Number(first);
  const most = Number(last);
  const canMiss = /\beach hit can miss\b/i.test(about);
  return Array.from({ length: most }, (_, index) => {
    const reached = Math.min(1, (most - index) / (most - least + 1));
    return canMiss ? reached * HIT_CHANCE ** index : reached;
  });
}

/** How many times its listed power an attack does on average in a turn, going by its description. */
export function averageHits(about: string): number {
  const rises = /\bpower rises\b/i.test(about);
  return chances(about).reduce((total, chance, index) => total + chance * (rises ? index + 1 : 1), 0);
}
