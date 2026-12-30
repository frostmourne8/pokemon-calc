/** Attacks that take two turns: one to charge up or get out of reach, or one to recover. */
const TWO_TURN_MOVES: ReadonlySet<string> = new Set([
  // Charge first
  'Bounce', 'Dig', 'Dive', 'Electro Shot', 'Fly', 'Meteor Beam', 'Phantom Force',
  'Razor Wind', 'Shadow Force', 'Skull Bash', 'Sky Attack', 'Sky Drop', 'Solar Beam', 'Solar Blade',
  // Recover after
  'Blast Burn', 'Eternabeam', 'Frenzy Plant', 'Giga Impact', 'Hydro Cannon', 'Hyper Beam', 'Meteor Assault',
  'Prismatic Laser', 'Roar of Time', 'Rock Wrecker',
]);

/** Attacks that knock out whoever uses them. */
const FAINTING_MOVES: ReadonlySet<string> = new Set(['Explosion', 'Misty Explosion', 'Self-Destruct']);

export function takesTwoTurns(name: string): boolean {
  return TWO_TURN_MOVES.has(name);
}

export function faintsUser(name: string): boolean {
  return FAINTING_MOVES.has(name);
}
