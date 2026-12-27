import { expect, it } from 'vitest';
import { parseCutoff } from './cutoffs';

it('accepts finite numbers of 0 or more', () => {
  expect(['0', '2.5'].map(parseCutoff)).toEqual([0, 2.5]);
});

it.each(['', ' ', 'abc', '-1', 'Infinity'])('rejects %j', (text) => {
  expect(() => parseCutoff(text)).toThrow('Expected a number of 0 or more');
});
