import { describe, expect, it } from 'vitest';
import type { Pokemon } from './pokemon';
import { buildOpponent, parsePokemon } from './pokemon';
import { toType } from './types';

const names = (p: Pokemon): readonly string[] => p.attacks.map((a) => a.name);

describe('parsePokemon', () => {
  it('fills empty attack slots with the own types', () => {
    expect(names(parsePokemon('Poi/Dra[Ele]'))).toEqual(['Ele', 'Poi', 'Dra']);
    expect(names(parsePokemon('Fir/Fly[Wat,Gra,Ele]'))).toEqual(['Wat', 'Gra', 'Ele', 'Fir']);
  });

  it('does not list an attack twice', () => {
    expect(names(parsePokemon('Fir[Fir]'))).toEqual(['Fir']);
  });

  it('treats the same type given twice as a single type', () => {
    expect(parsePokemon('Fir/Fir').type2).toBeUndefined();
  });

  it('rejects more than four attacks', () => {
    expect(() => parsePokemon('Fir[Wat,Ele,Gra,Ice,Fig]')).toThrow('at most 4 attacks');
    expect(names(parsePokemon('Fir[Wat,Ele,Gra,Ice,Ice]'))).toHaveLength(4);
  });

  it('rejects text it cannot read', () => {
    expect(() => parsePokemon('')).toThrow('Invalid format');
  });
});

it('gives an opponent its own types on top of up to four extra attacks', () => {
  const extra = ['Fir', 'Wat', 'Ele', 'Ice'].map(toType);
  const opponent = buildOpponent(toType('Gra'), toType('Poi'), extra);
  expect(names(opponent)).toEqual(['Gra', 'Poi', 'Fir', 'Wat', 'Ele', 'Ice']);
  expect(names(buildOpponent(toType('Gra'), undefined, [toType('Gra')]))).toEqual(['Gra']);
});
