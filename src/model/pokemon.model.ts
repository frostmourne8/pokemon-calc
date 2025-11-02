import { Neutral, Type } from "./types";

import { toTypesString } from "../utils";

export interface Pokemon {
    type1: Type;
    type2?: Type;
    attacks: Type[];
}

export function pokemonTypes(pokemon: Pokemon): Type[] {
    const types = [pokemon.type1];
    if(pokemon.type2) types.push(pokemon.type2);

    return types;
}

export function isTyped(attack: Type, source: Pokemon) {
    if(source.type1 === attack) return true;
    if(source.type2 === attack) return true;

    return false;
}

 export function formatPokemon(pokemon: Pokemon): string {
    const {type1, type2} = pokemon;

    const types = type2 ? `${type1.name}/${type2.name}` : type1.name;
    const attacks = pokemon.attacks.filter((a) => {
        if(a === type1) return false;
        if(type2 && a === type2) return false;

        return true;
    });

    const attacksStr = attacks.length > 0 ? `[${toTypesString(attacks)}]` : '';

    return `${types}${attacksStr}`;
}

export function getEffectiveness(target: Type | undefined, attack: Type) {
    if(typeof target === 'undefined') return Neutral;
    return attack.effective[target.name] || Neutral;
}