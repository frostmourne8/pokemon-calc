import { AllTypes, Type, TypeName, Weak } from "../model/types";
import { Pokemon, getEffectiveness, pokemonTypes } from "../model/pokemon.model";
import { Row, sortAndPrintRows, toTypesString } from "../utils";

import { attackOffsetsSummary } from "./attack-summary";

export interface EffectivenessSummary {
    veryWeak: Type[];
    weak: Type[];
    neutral: Type[];
    resistant: Type[];
    veryResistant: Type[];
    immune: Type[];
}

export interface MatchupSummary {
    goodMatchups: Type[];
    badMatchups: Type[];
}

export interface PokemonSummary {
    effectiveness: EffectivenessSummary;
    matchups: MatchupSummary;
    newGoodMatchups: NewGoodMatchupsSummary;
}

export type NewGoodMatchupsSummary = Record<TypeName, Type[]>;

export type OffsetBounds = {upper: number, lower: number};

export function pokemonSummary(pokemon: Pokemon, bounds: OffsetBounds): PokemonSummary {
    const effectiveness = effectivenessSummary(pokemon);
    const matchups = matchupSummary(pokemon, bounds);
    const newGoodMatchups = newGoodMatchupsSummary(pokemon, bounds, matchups);
    
    return {effectiveness, matchups, newGoodMatchups};
}

export function matchupSummary(pokemon: Pokemon, bounds: OffsetBounds): MatchupSummary {
    const {upper, lower} = bounds;
    const highOffset: Set<Type> = new Set();
    const lowOffset: Set<Type> = new Set();

    const summary = attackOffsetsSummary(pokemon, pokemonTypes(pokemon));
    for(const key in summary) {
        const offset = Number(key);
        const types = summary[key];

        if(offset > upper) {
            types.forEach((t) => highOffset.add(t));
        }
        if(offset < lower) {
            types.forEach((t) => {
                if(!highOffset.has(t)) lowOffset.add(t);
            });
        }
    }

    return {goodMatchups: [...highOffset], badMatchups: [...lowOffset]};
}

function effectivenessSummary(pokemon: Pokemon): EffectivenessSummary {
    const weak: Type[] = [];
    const veryWeak: Type[] = [];
    const neutral: Type[] = [];
    const resistant: Type[] = [];
    const veryResistant: Type[] = [];
    const immune: Type[] = [];

    for(const type of AllTypes) {
        const e1 = getEffectiveness(pokemon.type1, type);
        const e2 = getEffectiveness(pokemon.type2, type);

        const offset = e1.multipler * e2.multipler;
        switch(offset) {
            case 4:
                veryWeak.push(type);
                break;
            case 2:
                weak.push(type);
                break;
            case 1:
                neutral.push(type);
                break;
            case .5:
                resistant.push(type);
                break;
            case .25:
                veryResistant.push(type);
                break;
            case 0:
                immune.push(type);
                break;
        }
    }

    return {weak, veryWeak, neutral, resistant, veryResistant, immune};
}

function newGoodMatchupsSummary(pokemon: Pokemon, bounds: OffsetBounds, matchups: MatchupSummary) {
    const goodMatchups: NewGoodMatchupsSummary = {};

    const typesToCheck = AllTypes.filter((type) => {
        if(pokemon.type1 === type) return false;
        if(pokemon.type2 === type) return false;

        return true;
    });

    for(const type of typesToCheck) {
        const summary = attackOffsetsSummary(pokemon, [type]);
        for(const key in summary) {
            const offset = Number(key);
            const types = summary[key];

            if(offset > bounds.upper) {
                const filtered = types.filter((type) => {
                    return !matchups.goodMatchups.includes(type)
                });

                if(!(type.name in goodMatchups)) goodMatchups[type.name] = [...filtered];
                else goodMatchups[type.name].push(...filtered);
            }
        }
    }

    return goodMatchups;
}

export function printPokemonSummary(summary: PokemonSummary) {
    const {effectiveness, matchups, newGoodMatchups} = summary;
    printEffectivenessSummary(effectiveness);
    printMatchupsSummary(matchups);
    printNewGoodMatchupsSummary(newGoodMatchups);
}

function printEffectivenessSummary(summary: EffectivenessSummary) {
    const {weak, veryWeak, neutral, resistant, veryResistant, immune} = summary;

    console.info('Effectiveness\n================================');
    if(veryWeak.length > 0) console.info(`Very Weak: ${toTypesString(veryWeak)}`);
    if(weak.length > 0) console.info(`Weak: ${toTypesString(weak)}`);
    if(neutral.length > 0) console.info(`Neutral: ${toTypesString(neutral)}`);
    if(resistant.length > 0) console.info(`Resistant: ${toTypesString(resistant)}`);
    if(veryResistant.length > 0) console.info(`Very Resistant: ${toTypesString(veryResistant)}`);
    if(immune.length > 0) console.info(`Immune: ${toTypesString(immune)}`);
}

function printMatchupsSummary(summary: MatchupSummary) {
    const {goodMatchups, badMatchups} = summary;
    console.info('\nMatchups\n================================');
    console.info(`Good Against: ${toTypesString(goodMatchups)}`);
    console.info(`Bad Against: ${toTypesString(badMatchups)}`);
}

function printNewGoodMatchupsSummary(summary: NewGoodMatchupsSummary) {
    const rows: Row[] = [];
    for(const type in summary) {
        const types = summary[type];
        if(types.length > 0) {
            rows.push({label: type, value: toTypesString(types)});
        }
    }

    console.info('\nAttack types that add good matchups\n================================');
    if(rows.length > 0) {
        sortAndPrintRows(rows);
    } else {
        console.info('None');
    }
}