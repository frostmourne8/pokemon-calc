import { AllTypes, Neutral, Type, TypedMultiplier } from "../model/types";
import { Pokemon, isTyped, pokemonTypes } from "../model/pokemon.model";
import { multiplierToPercentage, toOffset, toTypesString } from "../utils";

type Percentage = string;
type AttackSummary = Record<Percentage, Type[]>;

export interface AttackReport {
    types: Type[];
    multiplier: number;
}

/**
 * Summary of the performance of a particular Pokemon's attack of a particular type.
 */
export function attackSummary(source: Pokemon, attack: Type, withOffset = false) {
    const summary: AttackSummary = {};
    for(const type of AllTypes) {
        const enemy: Pokemon = {type1: type};
        const multiplier = attackMultiplier(attack, source, enemy);

        if(!withOffset || multiplier === 0) {
            const percentage = multiplierToPercentage(multiplier);
            addToAttackSummary(summary, percentage, type);
        } else {
            const enemyMultiplier = attackMultiplier(type, enemy, source);
            const offset = toOffset(multiplier, enemyMultiplier);
            addToAttackSummary(summary, offset, type);
        }
    }

    return summary;
}

function addToAttackSummary(summary: AttackSummary, label: string, type: Type) {
    if(!(label in summary)) summary[label] = [type];
    else summary[label].push(type);
}

export function attackMultiplier(attack: Type, source: Pokemon, target: Pokemon): number {
    const {type1, type2} = target;
    
    const e1 = attack.effective[type1.name] || Neutral;
    let multipler = e1.multipler;

    if(isTyped(attack, source)) multipler *= TypedMultiplier;

    if(!type2) return multipler;

    const e2 = attack.effective[type2.name] || Neutral;
    return e1.multipler * e2.multipler;
}

export function findBestPokemonTypedAttacks(source: Pokemon, target: Pokemon): AttackReport {
    const types = pokemonTypes(source);
    return findBestAttacks(types, source, target);
}

export function findBestAttacks(types: Type[], source: Pokemon, target: Pokemon): AttackReport {
    const highest: AttackReport = {types: [], multiplier: 1};
    for(const type of types) {
        const multipler = attackMultiplier(type, source, target);
        if(multipler > highest.multiplier) {
            highest.types = [type];
            highest.multiplier = multipler;
        } else if(multipler === highest.multiplier) {
            highest.types.push(type);
        }
    }

    return highest;
}

export function printAttackSummary(summary: AttackSummary) {
    for(const percentage in summary) {
        const types = summary[percentage];
        const typesString = toTypesString(types);

        console.info(`${percentage} - ${typesString}`);
    }
}