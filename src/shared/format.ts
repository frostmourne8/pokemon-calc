import type { Ratio } from './matchups';
import type { Pokemon } from './pokemon';
import { pokemonTypes } from './pokemon';

const PERCENT = 100;
const MAX_DECIMALS = 3;

/** A multiplier as a change from normal damage, e.g. 3 is `+200%`. */
export function formatPercent(multiplier: number): string {
  if (multiplier === 0) return 'Immune';
  const percent = (multiplier - 1) * PERCENT;
  return `${percent > 0 ? '+' : ''}${percent.toFixed(0)}%`;
}

export function formatTimes(value: number): string {
  return `${Number(value.toFixed(MAX_DECIMALS))}×`;
}

function formatRatio(ratio: Ratio, formatNumber: (value: number) => string): string {
  if (ratio === null) return 'Impossible';
  if (ratio === Infinity) return 'Invincible';
  if (ratio === 0) return 'Immune';
  if (ratio === 1) return 'Even';
  return formatNumber(ratio);
}

export function formatRatioPercent(ratio: Ratio): string {
  return formatRatio(ratio, formatPercent);
}

export function formatRatioTimes(ratio: Ratio): string {
  return formatRatio(ratio, formatTimes);
}

/** The CLI's own notation: `Type1/Type2[Other,Attacks]`. */
export function formatPokemon(pokemon: Pokemon): string {
  const ownTypes = pokemonTypes(pokemon);
  const types = ownTypes.map((type) => type.name).join('/');
  const others = pokemon.attacks.filter((attack) => !ownTypes.includes(attack));
  return others.length > 0 ? `${types}[${others.map((a) => a.name).join(', ')}]` : types;
}
