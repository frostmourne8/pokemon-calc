import { Type, toType } from "./model/types";

import { Pokemon } from "./model/pokemon.model";

export function toPokemon(pokemonString: string): Pokemon {
    const match = pokemonString.match(
        /^\s*([^/\[\]]+)(?:\/([^/\[\]]+))?(?:\[(.+)\])?\s*$/
    );

    if (!match) {
        throw new Error(`Invalid format: ${pokemonString}`);
    }

    const [, t1, t2, elementsPart] = match;

    const attackStrs = elementsPart
        ? elementsPart.split(',').map(e => e.trim()).filter(Boolean)
        : [];

    const type1 = toType(t1.trim());
    const type2 = t2 ? toType(t2.trim()) : undefined;
    const attacks = attackStrs.map(toType);
    if(attacks.length < 4) attacks.push(type1);
    if(type2 && attacks.length < 4) attacks.push(type2);

    return  {type1, type2, attacks};
}

export function toTypesString(types: Type[]): string {
    return types.map(({name}) => name).join(', ');
}

export function multiplierToPercentage(multiplier: number): string {
    if(multiplier === 0) return 'Immune';
    return formatPercentage(multiplier);
}

export function calculateOffet(sourceMultiplier: number, targetMultiplier: number): number {
    if(sourceMultiplier === targetMultiplier) return 0;
    return sourceMultiplier / targetMultiplier;
}

export function formatOffset(offset: number): string {
    if(Number.isNaN(offset)) return 'Impossible';
    if(!Number.isFinite(offset)) return 'Invincible';
    if(offset === 0) return 'Even';

    return formatPercentage(offset);
}

export type Row = {label: string, value: string};
export function sortAndPrintRows(rows: Row[]) {
    const sorted = rows.sort((a, b) => a.label.localeCompare(b.label));
    for(const {label, value} of sorted) {
        console.info(`${label} - ${value}`);
    }
}

function formatPercentage(multiplier: number): string {
    if(multiplier === 0) console.info('IT IS ZERO!');

    const percent = (multiplier - 1) * 100;
    const prefix = (multiplier - 1) > 0 ? '+' : '';

    return `${prefix}${percent.toFixed(0)}%`;
}
