import { expect, it } from 'vitest';
import { averageHits } from './hits';

it.each([
  ['No additional effect.', 1],
  ['Hits 2-5 times in one turn.', 3],
  ['Usually goes first. Hits 2-5 times in one turn.', 3],
  ['Hits 2 times in one turn.', 2],
  ['Hits twice. 30% chance to make the target flinch.', 2],
  ['Always results in a critical hit. Hits 3 times.', 3],
  // 10, 20 and 30 power, any number of hits as likely.
  ['Hits 1-3 times. Power rises with each hit.', 10 / 3],
  // Later hits count only if none before them missed, at 90%.
  ['Hits 3 times. Each hit can miss, but power rises.', 1 + 2 * 0.9 + 3 * 0.81],
  ['Hits 10 times. Each hit can miss.', 6.513],
  // Not more than one hit in a turn.
  ['Hits two turns after being used.', 1],
  ['Power doubles with each hit. Repeats for 5 turns.', 1],
])('%s', (about, hits) => {
  expect(averageHits(about)).toBeCloseTo(hits, 3);
});
