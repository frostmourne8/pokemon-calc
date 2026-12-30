#!/usr/bin/env node

import { Command } from 'commander';
import { battleSummary } from '../shared/battle';
import { formatPercent, formatPokemon, formatRatioPercent } from '../shared/format';
import type { Cutoffs } from '../shared/matchups';
import { attackGroups, DEFAULT_CUTOFFS, ratioGroups } from '../shared/matchups';
import { parsePokemon } from '../shared/pokemon';
import { toType } from '../shared/types';
import { parseCutoff } from './cutoffs';
import { attackLines, battleLines, pokemonLines, teamLines, typesLines } from './print';

function print(lines: readonly string[]): void {
  console.info(lines.join('\n'));
}

function toCutoffs(options: Partial<Cutoffs>): Cutoffs {
  return { ...DEFAULT_CUTOFFS, ...options };
}

function withCutoffOptions(command: Command): Command {
  return command
    .option('-u, --upper <value>', 'Offsets of this or more are deemed good', parseCutoff)
    .option('-l, --lower <value>', 'Offsets below this are deemed bad', parseCutoff);
}

const program = new Command();

program
  .name('pokemon-calc')
  .description('Pokémon type matchup calculator')
  .version('1.0.0');

program
  .command('types')
  .description('Show the types table')
  .action(() => {
    print(typesLines());
  });

program
  .command('attack <a> <b>')
  .description('Generate a summary for a pokemon attacking with a type')
  .option('-o, --offsets', 'Show with enemy attack offsets')
  .action((a: string, b: string, options: { readonly offsets?: boolean }) => {
    const attack = toType(b);
    const pokemon = parsePokemon(a);
    const title = `${formatPokemon(pokemon)} attacking with ${attack.name}`;
    if (options.offsets) {
      print([
        title,
        'With Offsets',
        '',
        ...attackLines(ratioGroups(pokemon, [attack]), formatRatioPercent),
      ]);
    } else {
      print([title, ...attackLines(attackGroups(pokemon, [attack]), formatPercent)]);
    }
  });

program
  .command('battle <a> <b>')
  .description('Generate a summary for two pokemon battling')
  .action((a: string, b: string) => {
    const pokemon1 = parsePokemon(a);
    const pokemon2 = parsePokemon(b);
    print([
      `${formatPokemon(pokemon1)} battling against ${formatPokemon(pokemon2)}`,
      '',
      ...battleLines(battleSummary(pokemon1, pokemon2)),
    ]);
  });

withCutoffOptions(program.command('pokemon <a>'))
  .description('Generate a summary for a pokemon')
  .action((a: string, options: Partial<Cutoffs>) => {
    const pokemon = parsePokemon(a);
    print([`${formatPokemon(pokemon)} Summary`, '', ...pokemonLines(pokemon, toCutoffs(options))]);
  });

withCutoffOptions(program.command('team <pokemon...>'))
  .description('Generate a summary for a pokemon team')
  .action((members: readonly string[], options: Partial<Cutoffs>) => {
    const team = members.map(parsePokemon);
    print([
      'Pokemon Team Summary',
      team.map(formatPokemon).join(', '),
      '==================================',
      '',
      ...teamLines(team, toCutoffs(options)),
    ]);
  });

program.parse();
