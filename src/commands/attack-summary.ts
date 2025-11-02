import { AllTypes, Neutral, Type, TypedMultiplier } from "../model/types";
import { Pokemon, isTyped, pokemonTypes } from "../model/pokemon.model";
import { Row, calculateOffet, formatOffset, multiplierToPercentage, sortAndPrintRows, toTypesString } from "../utils";

type AttackSummary = Record<number, Type[]>;

export interface AttackReport {
    types: Type[];
    multiplier: number;
}

export interface BestAttackReport {
    type: Type;
    offset: number;
}

/**
 * Summary of the performance of a particular Pokemon's attack of a particular type.
 */
export function attackSummary(source: Pokemon, attacks: Type[]) {
    const summary: AttackSummary = {};
    for(const type of AllTypes) {
        const multiplier = bestAttackMultiplier(source, type, attacks);
        addToAttackSummary(summary, multiplier, type);
    }

    return summary;
}

export function attackOffsetsSummary(source: Pokemon, attacks: Type[]) {
    const summary: AttackSummary = {};
    for(const type of AllTypes) {
        const offset = bestAttackOffset(source, type, attacks);
        addToAttackSummary(summary, offset, type);
    }

    return summary;
}

function calcMultiplierForAttack(source: Pokemon, target: Type, attack: Type) {
    const enemy: Pokemon = {type1: target, attacks: [target]};
    return attackMultiplier(attack, source, enemy);
}

function bestAttackMultiplier(source: Pokemon, target: Type, attacks: Type[]) {
    let highest = Number.NEGATIVE_INFINITY;
    for(const attack of attacks) {
        const multipler = calcMultiplierForAttack(source, target, attack);
        if(multipler > highest) highest = multipler;
    }

    return highest;
}

function calcOffsetForAttack(source: Pokemon, target: Type, attack: Type) {
    const enemy: Pokemon = {type1: target, attacks: [target]};
    const multiplier = attackMultiplier(attack, source, enemy);
    const enemyMultiplier = attackMultiplier(target, enemy, source);
    return calculateOffet(multiplier, enemyMultiplier);
}

function bestAttackOffset(source: Pokemon, target: Type, attacks: Type[]) {
    let highest = Number.NEGATIVE_INFINITY;
    for(const attack of attacks) {
        const offset = calcOffsetForAttack(source, target, attack);
        if(offset > highest) highest = offset;
    }

    return highest;
}

function addToAttackSummary(summary: AttackSummary, multiplier: number, type: Type) {
    if(!(multiplier in summary)) summary[multiplier] = [type];
    else summary[multiplier].push(type);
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
    const rows: Row[] = [];
    for(const key in summary) {
        const multiplier = Number(key);
        const typesString = toTypesString(summary[key]);
        const label = multiplierToPercentage(multiplier);

        rows.push({label, value: typesString});
    }

    sortAndPrintRows(rows);
}

export function printAttackOffsetSummary(summary: AttackSummary) {
    const rows: Row[] = [];
    for(const key in summary) {
        const offset = Number(key);
        const typesString = toTypesString(summary[key]);
        const label = formatOffset(offset);

        rows.push({label, value: typesString});
    }

    sortAndPrintRows(rows);
}