#!/usr/bin/env node

import { AllTypes, TypeName, printTypes, toType } from "./model/types";
import { OffsetBounds, pokemonSummary, printPokemonSummary } from "./commands/pokemon-summary";
import { Pokemon, formatPokemon } from "./model/pokemon.model";
import { attackOffsetsSummary, attackSummary, printAttackOffsetSummary, printAttackSummary } from "./commands/attack-summary";
import { battleSummary, printBattleSummary } from "./commands/battle-summary";
import { printTeamSummary, teamSummary } from "./commands/team-summary";

import { Command } from "commander";
import { toPokemon } from "./utils";

const program = new Command();

program
  .name("pokemon-calc")
  .description("A simple calculator CLI built with TypeScript and Commander")
  .version("1.0.0");

program
  .command("types")
  .description("Show the types table")
  .action(() => {
    printTypes(AllTypes);
  });

// Attack Summary
program
  .command("attack <a> <b>")
  .description("Generate a summary for a pokemon attacking with a type")
  .option("-o, --offsets", "Show with enemy attack offsets")
  .action((a: string, b: TypeName, options: {offsets: boolean}) => {
    const attackType = toType(b);
    const pokemon = toPokemon(a);

    console.info(`${formatPokemon(pokemon)} attacking with ${attackType.name}`);
    
    if(options.offsets) {
        console.info('With Offsets\n');
        const summary = attackOffsetsSummary(pokemon, [attackType]);
        printAttackOffsetSummary(summary);
    } else {
        const summary = attackSummary(pokemon, [attackType]);
        printAttackSummary(summary);
    }
  });

program
  .command("battle <a> <b>")
  .description("Generate a summary for two pokemon battling")
  .action((a: string, b: string) => {
    const pokemon1 = toPokemon(a);
    const pokemon2 = toPokemon(b);

    console.info(`${formatPokemon(pokemon1)} battling against ${formatPokemon(pokemon2)}\n`);

    const summary = battleSummary(pokemon1, pokemon2);
    printBattleSummary(summary);
  });

const DEFAULT_UPPER_OFFSET = 3;
const DEFAULT_LOWER_OFFSET = .5;

program
  .command("pokemon <a>")
  .description("Generate a summary for a pokemon")
  .option("-u, --upper <value>", "The lower bound of offsets deemed good", Number)
  .option("-l, --lower <value>", "The uppper bound of offsets deemed bad", Number)
  .action((a: string, options: {upper?: number, lower?: number}) => {
    const pokemon = toPokemon(a);
    console.info(`${formatPokemon(pokemon)} Summary\n`);

    const upper = options.upper || DEFAULT_UPPER_OFFSET;
    const lower = options.lower || DEFAULT_LOWER_OFFSET;

    const summary = pokemonSummary(pokemon, {upper, lower});
    printPokemonSummary(summary);
  });

program
  .command("team <pokemon...>")
  .option("-u, --upper <value>", "The lower bound of offsets deemed good", Number)
  .option("-l, --lower <value>", "The uppper bound of offsets deemed bad", Number)
  .description("Generate a summary for a pokemon team")
  .action((pokemonTeam: string[], options: {upper?: number, lower?: number}) => {
    const team = pokemonTeam.map(toPokemon);
    console.info(`Pokemon Team Summary`);
    console.info(team.map(formatPokemon).join(', '));
    console.info('==================================\n');

    const upper = options.upper || DEFAULT_UPPER_OFFSET;
    const lower = options.lower || DEFAULT_LOWER_OFFSET;

    const summary = teamSummary(team, {upper, lower});
    printTeamSummary(summary);
  });

// Parse CLI arguments
program.parse();
