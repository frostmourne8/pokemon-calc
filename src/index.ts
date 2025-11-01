#!/usr/bin/env node

import { AllTypes, TypeName, printTypes, toType } from "./model/types";
import { attackSummary, printAttackSummary } from "./commands/attack-summary";

import { Command } from "commander";
import { Pokemon } from "./model/pokemon.model";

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

// Single Summary
program
  .command("attack <a> <b> [c]")
  .description("Generate a summary for a single pokemon")
  .action((a: TypeName, b: TypeName, c?: TypeName) => {
    const type1 = toType(a);
    const type2 = c ? toType(b) : undefined;
    const attackType = c ? toType(c): toType(b);
    const pokemon: Pokemon = {type1, type2};

    const summary = attackSummary(pokemon, attackType, true);
    printAttackSummary(summary);
  });

// Parse CLI arguments
program.parse();
