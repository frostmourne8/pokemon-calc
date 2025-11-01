import { Type } from "./types";

export interface Pokemon {
    type1: Type;
    type2?: Type;
}

export function pokemonTypes(pokemon: Pokemon): Type[] {
    const types = [pokemon.type1];
    if(pokemon.type2) types.push(pokemon.type2);

    return types;
}