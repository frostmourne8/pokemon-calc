import { AllTypes, Neutral, Type } from "../model/types";
import { Pokemon, pokemonTypes } from "../model/pokemon.model";

import { multiplierToPercentage } from "../utils";

type Percentage = string;
type AttackSummary = Record<Percentage, Type[]>;

export interface AttackReport {
    type: Type;
    multiplier: number;
}

/**
 * Summary of the performance of a particular Pokemon's attack of a particular type.
 */
export function attackSummary(pokemon: Pokemon, attack: Type, withOffset: boolean) {
    const summary: AttackSummary = {};
    for(const type of AllTypes) {
        const multiplier = attackMultiplierForType(pokemon, attack, type, withOffset);
        const percentage = multiplierToPercentage(multiplier);

        if(!(percentage in summary)) summary[percentage] = [type];
        else summary[percentage].push(type);
    }

    return summary;
}

function attackMultiplierForType(pokemon: Pokemon, attack: Type, enemyType: Type, withOffset: boolean) {
    const enemy: Pokemon = {type1: enemyType};
    const multiplier = attackMultiplier(attack, enemy);
    if(!withOffset) return multiplier;

    const enemyMultiplier = findBestPokemonTypedAttack(enemy, pokemon);
    return multiplier - enemyMultiplier.multiplier;
}

export function attackMultiplier(attack: Type, pokemon: Pokemon): number {
    const e1 = pokemon.type1.effective[attack.name] || Neutral;
    const e2 = pokemon.type2?.effective[attack.name] || Neutral;
    
    return e1.multipler * e2.multipler;
}

export function findBestPokemonTypedAttack(p1: Pokemon, p2: Pokemon): AttackReport {
    const types = pokemonTypes(p1);
    return findBestAttack(types, p2);
}

export function findBestAttack(types: Type[], pokemon: Pokemon): AttackReport {
    const highest = {type: types[0], multiplier: attackMultiplier(types[0], pokemon)};
    for(const type of types) {
        const multipler = attackMultiplier(type, pokemon);
        if(multipler > highest.multiplier) {
            highest.type = type;
            highest.multiplier = multipler;
        }
    }

    return highest;
}

export function printAttackSummary(summary: AttackSummary) {
    for(const percentage in summary) {
        const types = summary[percentage];
        const typesString = types.join(', ');

        console.info(`${percentage} - ${typesString}`);
    }
}