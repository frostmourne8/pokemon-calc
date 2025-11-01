import { Type, toType } from "./model/types";

import { Pokemon } from "./model/pokemon.model";

export function toPokemon(pokemonString: string): Pokemon {
    const [t1, t2] = pokemonString.split('/');
    return  {
        type1: toType(t1),
        type2: t2 ? toType(t2) : undefined
    };
}

export function toTypesString(types: Type[]): string {
    return types.map(({name}) => name).join(', ');
}

export function multiplierToPercentage(multiplier: number): string {
    if(multiplier === 0) return 'Immune';
    return formatPercentage(multiplier);
}

export function toOffset(multiplier: number, enemyMultiplier: number): string {
    if(multiplier === 0) return 'Immune';
    const offset = multiplier / enemyMultiplier;
    return formatPercentage(offset);
}

function formatPercentage(multiplier: number): string {
    const percent = (multiplier - 1) * 100;
    const prefix = (multiplier - 1) > 0 ? '+' : '';

    return `${prefix}${percent.toFixed(0)}%`;
}
