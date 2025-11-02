import { Neutral, Type } from "./types";

export interface Pokemon {
    type1: Type;
    type2?: Type;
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
    if(type2) return `${type1.name}/${type2.name}`;
    else return type1.name;
 }

 export function getEffectiveness(target: Type | undefined, attack: Type) {
    if(typeof target === 'undefined') return Neutral;
    return attack.effective[target.name] || Neutral;
 }