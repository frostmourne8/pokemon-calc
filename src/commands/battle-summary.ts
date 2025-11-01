import { AttackReport, findBestAttack, findBestPokemonTypedAttack } from "./attack-summary";

import { AllTypes } from "../model/types";
import { Pokemon } from "../model/pokemon.model";

interface BattleSummary {
    bestAttack: AttackReport;
    bestTypedAttack: AttackReport;

    scariestAttack: AttackReport;
    scariestTypedAttack: AttackReport;

    totalOffset: number;
}

export function battleSummary(p1: Pokemon, p2: Pokemon): BattleSummary {
    const bestAttack = findBestAttack(AllTypes, p2);
    const bestTypedAttack = findBestPokemonTypedAttack(p1, p2);
    const scariestAttack = findBestAttack(AllTypes, p1);
    const scariestTypedAttack = findBestPokemonTypedAttack(p2, p1);

    const totalOffset = bestAttack.multiplier - scariestAttack.multiplier;
    
    return {bestAttack, bestTypedAttack, scariestAttack, scariestTypedAttack, totalOffset};
}