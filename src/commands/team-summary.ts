import { AllTypes, Type, TypeName } from "../model/types";
import { OffsetBounds, matchupSummary } from "./pokemon-summary";
import { Pokemon, formatPokemon } from "../model/pokemon.model";

type TypeMatchups = Record<TypeName, Pokemon[]>;

interface TeamSummary {
    typeMatchups: TypeMatchups;
    missingMatchups: TypeName[];
}

export function teamSummary(team: Pokemon[], bounds: OffsetBounds): TeamSummary {
    const typeMatchups = getGoodTypeMatchups(team, bounds);
    const missingMatchups = getMissingMatchUps(typeMatchups);

    return {typeMatchups, missingMatchups};
}

function getGoodTypeMatchups(team: Pokemon[], bounds: OffsetBounds) {
    const matchups = AllTypes.reduce((acc, type) => {
      acc[type.name] = [];
      return acc;
    }, {} as TypeMatchups);

    for(const pokemon of team) {
        const summary = matchupSummary(pokemon, bounds);
        for(const type of summary.goodMatchups) {
            matchups[type.name].push(pokemon);
        }
    }

    return matchups;
}

function getMissingMatchUps(matchups: TypeMatchups): TypeName[] {
    const types: TypeName[] = [];
    for(const type in matchups) {
        if(matchups[type].length === 0) {
            types.push(type);
        }
    }

    return types;
}

export function printTeamSummary(summary: TeamSummary) {
    printTypeMatchups(summary.typeMatchups);
    console.info('');
    printMissingMatchups(summary.missingMatchups);
}

function printTypeMatchups(matchups: TypeMatchups) {
    for(const type in matchups) {
        const pokemon = matchups[type];
        const value = pokemon.map((p) => `(${formatPokemon(p)})`).join(', ');

        console.info(`${type} - ${value}`);
    }
}

function printMissingMatchups(missingMatchups: TypeName[]) {
    console.info(`Uncovered Types: ${missingMatchups.join(', ')}`);
}