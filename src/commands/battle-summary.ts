import { AttackReport, findBestAttacks, findBestPokemonTypedAttacks } from "./attack-summary";
import { calculateOffet, formatOffset, multiplierToPercentage, toTypesString } from "../utils";

import { AllTypes } from "../model/types";
import { Pokemon } from "../model/pokemon.model";

interface BattleSummary {
    bestAttacks: AttackReport;
    bestTypedAttacks: AttackReport;

    scariestAttacks: AttackReport;
    scariestTypedAttacks: AttackReport;
}

export function battleSummary(p1: Pokemon, p2: Pokemon): BattleSummary {
    const bestAttacks = findBestAttacks(AllTypes, p1, p2);
    const bestTypedAttacks = findBestPokemonTypedAttacks(p1, p2);
    const scariestAttacks = findBestAttacks(AllTypes, p2, p1);
    const scariestTypedAttacks = findBestPokemonTypedAttacks(p2, p1);
    
    return {bestAttacks, bestTypedAttacks, scariestAttacks, scariestTypedAttacks};
}

export function printBattleSummary(summary: BattleSummary) {
    const {bestAttacks, bestTypedAttacks, scariestAttacks, scariestTypedAttacks} = summary;
    
    const bestAttacksPercentage = multiplierToPercentage(bestAttacks.multiplier);
    const bestAttackTypes = toTypesString(bestAttacks.types);

    const scariestAttacksPercentage = multiplierToPercentage(scariestAttacks.multiplier);
    const scariestAttackTypes = toTypesString(scariestAttacks.types);

    const scariestTypedAttacksPercentage = multiplierToPercentage(scariestTypedAttacks.multiplier);
    const scariestTypedAttackTypes = toTypesString(scariestTypedAttacks.types);

    const attackOffset = calculateOffet(bestAttacks.multiplier, scariestAttacks.multiplier);
    const typedAttackOffset = calculateOffet(bestTypedAttacks.multiplier, scariestTypedAttacks.multiplier);

    console.info(`Best Attacks [${bestAttacksPercentage}]: ${bestAttackTypes}`);
    console.info(`Best Typed Attacks [${multiplierToPercentage(bestTypedAttacks.multiplier)}]: ${toTypesString(bestTypedAttacks.types)} `);
    console.info('');
    console.info(`Scariest Attacks [${scariestAttacksPercentage}]: ${scariestAttackTypes}`);
    console.info(`Scariest Typed Attack [${scariestTypedAttacksPercentage}]: ${scariestTypedAttackTypes}`);
    console.info('');
    console.info(`Attack Offset: ${formatOffset(attackOffset)}`);
    console.info(`Typed Attack Offset: ${formatOffset(typedAttackOffset)}`);
}