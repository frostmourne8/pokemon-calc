/** Their damage ignores type matchups (or, for Hidden Power, its type varies). */
export const UNTYPED_MOVES: ReadonlySet<string> = new Set([
  'bide', 'comeuppance', 'counter', 'dragon-rage', 'endeavor', 'final-gambit', 'fissure',
  'guardian-of-alola', 'guillotine', 'hidden-power', 'horn-drill', 'metal-burst', 'mirror-coat',
  'natures-madness', 'night-shade', 'psywave', 'ruination', 'seismic-toss', 'sheer-cold',
  'sonic-boom', 'super-fang',
]);

/** The same by name, such as "Nature’s Madness". */
export function isUntyped(name: string): boolean {
  return UNTYPED_MOVES.has(name.toLowerCase().replaceAll(/['’]/g, '').replaceAll(' ', '-'));
}
