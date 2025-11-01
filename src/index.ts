#!/usr/bin/env node

import { AllTypes, TypeName, printTypes, toType } from "./model/types";
import { Pokemon, formatPokemon } from "./model/pokemon.model";
import { attackSummary, printAttackSummary } from "./commands/attack-summary";
import { battleSummary, printBattleSummary } from "./commands/battle-summary";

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

    const summary = attackSummary(pokemon, attackType, options.offsets);
    printAttackSummary(summary);
  });

program
  .command("battle <a> <b>")
  .description("Generate a summary for a pokemon attacking with a type")
  .action((a: string, b: TypeName, options: {offsets: boolean}) => {
    const pokemon1 = toPokemon(a);
    const pokemon2 = toPokemon(b);

    console.info(`${formatPokemon(pokemon1)} battling against ${formatPokemon(pokemon2)}\n`);

    const summary = battleSummary(pokemon1, pokemon2);
    printBattleSummary(summary);
  });

// Parse CLI arguments
program.parse();
